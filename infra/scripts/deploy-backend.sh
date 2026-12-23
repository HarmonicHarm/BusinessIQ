#!/bin/bash
set -euo pipefail

export AWS_SHARED_CREDENTIALS_FILE=/etc/businessiq-ecr.credentials

REGISTRY="267924476972.dkr.ecr.us-east-2.amazonaws.com"
REPOSITORY="businessiq-api"
REGION="us-east-2"
NAMESPACE="businessiq"
DEPLOYMENT="businessiq-api"

CURRENT_IMAGE=$(/usr/local/bin/k3s kubectl get deployment "$DEPLOYMENT" \
  -n "$NAMESPACE" \
  -o jsonpath='{.spec.template.spec.containers[?(@.name=="fastapi")].image}')

RELEASE=$(/snap/bin/aws ecr describe-images \
  --repository-name "$REPOSITORY" \
  --image-ids imageTag=lightsail \
  --region "$REGION" \
  --query 'imageDetails[0]' \
  --output json)

LATEST_DIGEST=$(echo "$RELEASE" | jq -er '.imageDigest')

LATEST_IMAGE="$REGISTRY/$REPOSITORY@$LATEST_DIGEST"

echo "Current image: $CURRENT_IMAGE"
echo "Latest image: $LATEST_IMAGE"

if [[ "$CURRENT_IMAGE" == *@sha256:* ]]; then
    CURRENT_DIGEST="${CURRENT_IMAGE##*@}"
else
    CURRENT_TAG="${CURRENT_IMAGE##*:}"

    CURRENT_DIGEST=$(/snap/bin/aws ecr describe-images \
      --repository-name "$REPOSITORY" \
      --image-ids imageTag="$CURRENT_TAG" \
      --region "$REGION" \
      --query 'imageDetails[0].imageDigest' \
      --output text)
fi

if [[ "$CURRENT_DIGEST" == "$LATEST_DIGEST" ]]; then
    echo "Already up to date."
    exit 0
fi

echo "New release detected."

KUBECTL=(/usr/local/bin/k3s kubectl -n "$NAMESPACE")
STATE_DIR="/var/lib/businessiq-deploy"
FAILED_FILE="$STATE_DIR/failed-digest"

install -d -m 700 "$STATE_DIR"

if [[ -f "$FAILED_FILE" ]] && [[ "$(cat "$FAILED_FILE")" == "$LATEST_DIGEST" ]]; then
    echo "Skipping previously failed release."
    exit 0
fi

if [[ "${1:-}" != "--apply" ]]; then
    echo "Preview only. No deployment performed."
    exit 0
fi

API_IP=$("${KUBECTL[@]}" get service "$DEPLOYMENT" \
  -o jsonpath='{.spec.clusterIP}')

check_health() {
    curl -fsS --retry 5 --retry-connrefused --retry-delay 2 --retry-max-time 15 --connect-timeout 2 --max-time 5 "http://$API_IP/health" |
      jq -e '.status == "ok"' >/dev/null &&
    curl -fsS --retry 5 --retry-connrefused --retry-delay 2 --retry-max-time 15 --connect-timeout 2 --max-time 5 "http://$API_IP/metrics" |
      jq -e 'has("revenue") and has("gross_profit")' >/dev/null
}

echo "Deploying new image..."

"${KUBECTL[@]}" set image deployment/"$DEPLOYMENT" \
  fastapi="$LATEST_IMAGE"

if "${KUBECTL[@]}" rollout status deployment/"$DEPLOYMENT" \
  --timeout=120s && check_health; then

    echo "Deployment successful."
    rm -f "$FAILED_FILE"

else
    echo "Deployment failed. Restoring previous image."

    echo "$LATEST_DIGEST" > "$FAILED_FILE"

    "${KUBECTL[@]}" set image deployment/"$DEPLOYMENT" \
      fastapi="$CURRENT_IMAGE"

    "${KUBECTL[@]}" rollout status deployment/"$DEPLOYMENT" \
      --timeout=120s

    check_health

    echo "Previous version restored successfully."
    exit 1
fi
