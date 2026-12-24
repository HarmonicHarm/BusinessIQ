from unittest.mock import patch

import pandas as pd
import pytest

from fastapi.testclient import TestClient
from pydantic import ValidationError

from api import app
from insight_metrics import calculate_insight_metrics
from insights import BusinessInsights, generate_insights


client = TestClient(app)


# ==========================================
# TEST DATA
# ==========================================

@pytest.fixture
def sample_data():

    return pd.DataFrame([
        {
            "order_id": "O1",
            "product_name": "Coffee",
            "quantity": 2,
            "unit_price": 10,
            "unit_cost": 4,
            "order_date": "2025-01-01",
            "status": "completed"
        },
        {
            "order_id": "O1",
            "product_name": "Tea",
            "quantity": 3,
            "unit_price": 6,
            "unit_cost": 2,
            "order_date": "2025-01-01",
            "status": "completed"
        },
        {
            "order_id": "O2",
            "product_name": "Coffee",
            "quantity": 1,
            "unit_price": 10,
            "unit_cost": 4,
            "order_date": "2025-02-01",
            "status": "completed"
        },
        {
            "order_id": "O3",
            "product_name": "Tea",
            "quantity": 1,
            "unit_price": 6,
            "unit_cost": 2,
            "order_date": "2025-02-02",
            "status": "cancelled"
        }
    ])


# ==========================================
# SIMULATED GEMINI RESPONSE
# ==========================================

@pytest.fixture
def mock_report():

    return BusinessInsights(
        executive_summary="Revenue reached $48.",

        key_findings=[
            {
                "title": "Coffee leads revenue",
                "explanation": "Coffee generated the most revenue.",
                "evidence": "Coffee revenue was $30."
            }
        ],

        risks=[
            {
                "title": "Limited historical data",
                "severity": "Medium",
                "explanation": "The dataset is small.",
                "evidence": "Only two completed orders."
            }
        ],

        recommendations=[
            {
                "title": "Monitor coffee sales",
                "priority": "High",
                "action": "Track coffee sales weekly.",
                "justification": "Coffee leads revenue.",
                "evidence": "Coffee generated $30.",
                "kpi": "Weekly coffee revenue"
            }
        ],

        question_response={
            "answer": "Coffee generated the most revenue.",
            "evidence": "Coffee generated $30.",
            "limitations": "Small sample size."
        },

        limitations=["Limited historical data."]
    )


# ==========================================
# BUSINESS STATISTICS TESTS
# ==========================================

def test_revenue(sample_data):

    results = calculate_insight_metrics(sample_data)

    assert results["business_overview"]["revenue"] == 48


def test_gross_profit(sample_data):

    results = calculate_insight_metrics(sample_data)

    assert results["business_overview"]["gross_profit"] == 30


def test_top_product(sample_data):

    results = calculate_insight_metrics(sample_data)

    top_product = results[
        "product_analysis"
    ]["top_revenue_products"][0]

    assert top_product["product"] == "Coffee"
    assert top_product["revenue"] == 30


def test_cancelled_orders_excluded(sample_data):

    results = calculate_insight_metrics(sample_data)

    assert results["business_overview"]["completed_orders"] == 2
    assert results["business_overview"]["units_sold"] == 6


def test_missing_product_information(sample_data):

    df = sample_data.drop(columns=["product_name"])

    results = calculate_insight_metrics(df)

    assert results["product_analysis"] is None


def test_missing_dates(sample_data):

    df = sample_data.drop(columns=["order_date"])

    results = calculate_insight_metrics(df)

    assert results["time_analysis"] is None


def test_missing_costs(sample_data):

    df = sample_data.drop(columns=["unit_cost"])

    results = calculate_insight_metrics(df)

    assert results["business_overview"]["gross_profit"] is None


# ==========================================
# AI GENERATION TESTS
# ==========================================

def test_missing_api_key(sample_data, monkeypatch):

    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)

    with pytest.raises(RuntimeError, match="API key"):

        generate_insights(sample_data)


def test_question_length(sample_data):

    with pytest.raises(ValueError):

        generate_insights(
            sample_data,
            question="A" * 501
        )


def test_ai_report(sample_data, mock_report, monkeypatch):

    monkeypatch.setenv("GOOGLE_API_KEY", "test-key")

    with patch("insights.ChatGoogleGenerativeAI") as mock_ai:

        model = mock_ai.return_value

        structured_model = (
            model.with_structured_output.return_value
        )

        structured_model.invoke.return_value = mock_report

        result = generate_insights(
            sample_data,
            question="Which product generates the most revenue?"
        )

        assert isinstance(result, BusinessInsights)
        assert result.question_response is not None
        assert len(result.recommendations) == 1

        structured_model.invoke.assert_called_once()


def test_empty_ai_response(sample_data, monkeypatch):

    monkeypatch.setenv("GOOGLE_API_KEY", "test-key")

    with patch("insights.ChatGoogleGenerativeAI") as mock_ai:

        model = mock_ai.return_value

        structured_model = (
            model.with_structured_output.return_value
        )

        structured_model.invoke.return_value = None

        with pytest.raises(RuntimeError):

            generate_insights(sample_data)


def test_invalid_report_structure():

    with pytest.raises(ValidationError):

        BusinessInsights.model_validate({
            "executive_summary": "Incomplete report"
        })


# ==========================================
# FASTAPI ENDPOINT TESTS
# ==========================================

def test_insights_endpoint(sample_data, mock_report):

    with (
        patch("api.resolve_dataset", return_value=sample_data),
        patch("api.generate_insights", return_value=mock_report)
        as mock_generate
    ):

        response = client.post(
            "/analyze/insights",
            data={
                "example": "coffee",
                "question": "Which product performs best?"
            }
        )

        assert response.status_code == 200

        result = response.json()

        assert "executive_summary" in result
        assert "key_findings" in result
        assert "risks" in result
        assert "recommendations" in result
        assert "limitations" in result

        mock_generate.assert_called_once()


def test_upload_requires_consent():

    with patch("api.generate_insights") as mock_generate:

        response = client.post(
            "/analyze/insights",
            files={
                "file": (
                    "sample.csv",
                    b"order_id,quantity\nO1,2",
                    "text/csv"
                )
            },
            data={
                "ai_consent": "false"
            }
        )

        assert response.status_code == 400

        mock_generate.assert_not_called()


def test_ai_service_unavailable(sample_data):

    with (
        patch("api.resolve_dataset", return_value=sample_data),
        patch(
            "api.generate_insights",
            side_effect=RuntimeError("Private provider error")
        )
    ):

        response = client.post(
            "/analyze/insights",
            data={"example": "coffee"}
        )

        assert response.status_code == 503
        assert "Private provider error" not in response.text


def test_ai_rate_limit(sample_data):

    with (
        patch("api.resolve_dataset", return_value=sample_data),
        patch(
            "api.generate_insights",
            side_effect=Exception("429 quota exceeded")
        )
    ):

        response = client.post(
            "/analyze/insights",
            data={"example": "coffee"}
        )

        assert response.status_code == 429