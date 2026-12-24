FROM python:3.13-slim

WORKDIR /app

COPY pyproject.toml uv.lock ./

RUN pip install --no-cache-dir uv \
    && uv sync --frozen --no-dev

COPY api.py db.py analysis.py ingestion.py standardization.py uploaded_analysis.py examples.py forecasting.py insights.py insight_metrics.py ./

COPY sql/ ./sql/
COPY data/ ./data/

EXPOSE 8000

CMD ["uv", "run", "--no-sync", "uvicorn", "api:app", "--host", "0.0.0.0", "--port", "8000"]