#!/bin/bash
set -euo pipefail

export AWS_SHARED_CREDENTIALS_FILE=/etc/businessiq-ecr.credentials

REGISTRY="267924476972.dkr.ecr.us-east-2.amazonaws.com"
REGION="us-east-2"

/snap/bin/aws ecr get-authorization-token \
  --region "$REGION" \
  --output json |
jq -e --arg registry "$REGISTRY" '
  .authorizationData[0].authorizationToken |
  select(type == "string" and length > 0) |
  {
    apiVersion: "v1",
    kind: "Secret",
    metadata: {
      name: "ecr-secret",
      namespace: "businessiq"
    },
    type: "kubernetes.io/dockerconfigjson",
    data: {
      ".dockerconfigjson": ({auths: {($registry): {auth: .}}} | tojson | @base64)
    }
  }' |
/usr/local/bin/k3s kubectl apply --server-side -f -

echo "ECR credentials refreshed successfully"
