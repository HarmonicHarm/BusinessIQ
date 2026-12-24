# BusinessIQ

[Try BusinessIQ](https://businessanalytics.amplify.app) · [Backend CI](https://github.com/HarmonicHarm/test_website/actions)

BusinessIQ turns sales transactions into a performance overview, a revenue forecast and an AI report with supporting figures. Try the fictional Electronics Store dataset without uploading a file.

## Try the demo

1. Select **Electronics Store** and open **Business Overview**. The sample has 4,000 orders. The 3,701 completed orders generated $295,593.35 in revenue and $153,779.35 in gross profit.
2. Open **Sales Forecast** and compare the projection with historical sales.
3. Open **AI Insights** and ask “Which products should I prioritize to increase gross profit, and why?” Review the evidence and limitations before acting on an answer.
4. Select **Download PDF Report** to save the existing analysis, including available revenue charts, without another model request.

## How it works

```mermaid
flowchart LR
  A[Next.js on Amplify] -->|HTTPS| B[Traefik on Lightsail]
  B --> C[FastAPI on K3s]
  C --> D[PostgreSQL]
  C --> E[Pandas analytics and forecasting]
  E -->|Aggregated results| F[LangChain and Gemini]
  F -->|Structured report| C
  A -->|Existing report and metrics| G[PDF in browser]
```

Python computes the sales metrics. Gemini interprets those figures, identifies risks and recommends actions. The PDF uses the calculated figures for charts. Missing cost, date or product data limits which metrics and charts are available.

Use fictional data only. AI features can transmit information to Google Gemini, including product names, statistics and questions. Keep personal and confidential information out of uploads and prompts.

## Development

Use Node.js with npm, Python 3.13, uv and a local PostgreSQL database. From the repository root, install the frontend dependencies with `npm install`. Set `NEXT_PUBLIC_API_URL` to the backend address or use the default `http://localhost:8000`.

For the backend, configure PostgreSQL connection variables (`PGHOST`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`). Initialize a fresh demo database using `backend/sql/schema.sql` and load the products, orders and order_items CSVs in that order. See the [CI workflow](.github/workflows/deploy-backend.yml) for the exact test database setup. Set `GOOGLE_API_KEY` in the backend environment for live AI features. Keep credentials out of Git.

In one terminal, run:

```sh
cd backend
uv sync --frozen
uv run uvicorn api:app --reload
```

In another terminal, run `npm run dev` from the repository root. Visit http://localhost:3000.

## Testing and deployment

From `backend/`, run `uv run python -m pytest tests/ -q`. AI tests simulate provider responses to check validation, consent and failures without paid requests.

Backend pushes to master trigger GitHub Actions tests against PostgreSQL, followed by a Docker build and publication to Amazon ECR. A Lightsail timer checks for releases and rolls back failed deployments. Amplify deploys the frontend separately. Changes to Traefik routes require a separate cluster update.
