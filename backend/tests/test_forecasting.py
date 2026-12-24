import json

import pandas as pd
import pytest

from fastapi.testclient import TestClient

from api import app
from forecasting import (
    forecast_revenue,
    forecast_sales,
    get_coverage
)

from examples import get_electronics_data


client = TestClient(app)


# ==========================================
# TEST DATASETS
# ==========================================

@pytest.fixture
def electronics():
    return get_electronics_data()


@pytest.fixture
def coffee():

    return pd.DataFrame({
        "order_date": [
            "2025-10-01",
            "2025-10-01",
            "2025-10-02",
            "2025-10-03"
        ],
        "quantity": [2, 3, 1, 1],
        "unit_price": [10, 6, 10, 6],
        "status": [
            "completed",
            "completed",
            "completed",
            "cancelled"
        ]
    })


@pytest.fixture
def monthly_data():

    return pd.DataFrame({
        "order_date": [
            "2025-01-01",
            "2025-02-01",
            "2025-03-31"
        ],
        "quantity": [1, 1, 1],
        "unit_price": [100, 110, 121],
        "status": [
            "completed",
            "completed",
            "completed"
        ]
    })


# ==========================================
# FORECAST MATHEMATICS
# ==========================================

def test_starting_revenue():

    result = forecast_revenue(10000)

    assert result["starting_revenue"] == 10000


def test_default_forecast_duration():

    result = forecast_revenue(10000)

    assert result["forecast_months"] == 6


def test_projection_count():

    result = forecast_revenue(10000, months=12)

    assert len(result["projections"]) == 13


def test_conservative_growth():

    result = forecast_revenue(10000)

    assert result["projections"][1]["conservative"] == 9500


def test_expected_growth():

    result = forecast_revenue(10000)

    assert result["projections"][1]["expected"] == 10500


def test_optimistic_growth():

    result = forecast_revenue(10000)

    assert result["projections"][1]["optimistic"] == 11000


def test_compound_growth():

    result = forecast_revenue(10000)

    assert result["projections"][2]["expected"] == 11025


def test_cumulative_revenue():

    result = forecast_revenue(10000)

    assert result["cumulative_revenue"]["expected"] == 71420.09


def test_final_month_revenue():

    result = forecast_revenue(10000)

    assert result["final_month_revenue"]["expected"] == 13400.96


def test_zero_growth():

    result = forecast_revenue(
        10000,
        conservative_rate=0,
        expected_rate=0,
        optimistic_rate=0
    )

    assert result["cumulative_revenue"]["expected"] == 60000


def test_zero_starting_revenue():

    result = forecast_revenue(0)

    assert result["cumulative_revenue"]["expected"] == 0


def test_complete_revenue_loss():

    result = forecast_revenue(
        10000,
        conservative_rate=-100
    )

    assert result["projections"][1]["conservative"] == 0


# ==========================================
# INPUT VALIDATION
# ==========================================

def test_negative_revenue():

    with pytest.raises(ValueError):
        forecast_revenue(-100)


def test_invalid_months_zero():

    with pytest.raises(ValueError):
        forecast_revenue(10000, months=0)


def test_invalid_months_above_limit():

    with pytest.raises(ValueError):
        forecast_revenue(10000, months=25)


def test_fractional_months():

    with pytest.raises(ValueError):
        forecast_revenue(10000, months=2.5)


def test_invalid_growth_order():

    with pytest.raises(ValueError):

        forecast_revenue(
            10000,
            conservative_rate=20,
            expected_rate=5,
            optimistic_rate=10
        )


def test_excessive_positive_growth():

    with pytest.raises(ValueError):

        forecast_revenue(
            10000,
            optimistic_rate=101
        )


def test_excessive_negative_growth():

    with pytest.raises(ValueError):

        forecast_revenue(
            10000,
            conservative_rate=-101
        )


def test_infinite_revenue():

    with pytest.raises(ValueError):
        forecast_revenue(float("inf"))


def test_nan_revenue():

    with pytest.raises(ValueError):
        forecast_revenue(float("nan"))


# ==========================================
# HISTORICAL DATA ANALYSIS
# ==========================================

def test_historical_month_count(electronics):

    result = forecast_sales(electronics)

    assert result["covered_months"] == 24


def test_electronics_baseline(electronics):

    result = forecast_sales(electronics)

    assert result["starting_revenue"] == 17567.80


def test_historical_growth(electronics):

    result = forecast_sales(electronics)

    assert result["historical_monthly_growth"] == 4.25


def test_historical_trend_revenue(electronics):

    result = forecast_sales(electronics)

    assert result["cumulative_revenue"]["trend"] == 122245.09


def test_electronics_expected_revenue(electronics):

    result = forecast_sales(electronics)

    assert result["cumulative_revenue"]["expected"] == 125469.37


def test_forecast_calendar_dates(electronics):

    result = forecast_sales(electronics)

    assert result["projections"][0]["period"] == "2025-12"
    assert result["projections"][1]["period"] == "2026-01"
    assert result["projections"][6]["period"] == "2026-06"


def test_historical_revenue_total(electronics):

    result = forecast_sales(electronics)

    total = sum(
        row["revenue"]
        for row in result["history"]
    )

    assert round(total, 2) == 295593.35


def test_three_month_average(monthly_data):

    result = forecast_sales(monthly_data)

    assert result["starting_revenue"] == 110.33


def test_known_compound_growth(monthly_data):

    result = forecast_sales(monthly_data)

    assert result["historical_monthly_growth"] == 10.0


def test_missing_month(monthly_data):

    df = monthly_data.drop(index=1)

    with pytest.raises(ValueError):
        forecast_sales(df)


def test_empty_dataset(monthly_data):

    df = monthly_data.iloc[0:0]

    with pytest.raises(ValueError):
        forecast_sales(df)


def test_missing_date_column(monthly_data):

    df = monthly_data.drop(columns=["order_date"])

    with pytest.raises(ValueError):
        forecast_sales(df)


def test_invalid_date(monthly_data):

    monthly_data.loc[0, "order_date"] = "invalid"

    with pytest.raises(ValueError):
        forecast_sales(monthly_data)


def test_future_date(monthly_data):

    monthly_data.loc[0, "order_date"] = "2099-01-01"

    with pytest.raises(ValueError):
        forecast_sales(monthly_data)


def test_negative_quantity(monthly_data):

    monthly_data.loc[0, "quantity"] = -1

    with pytest.raises(ValueError):
        forecast_sales(monthly_data)


def test_negative_price(monthly_data):

    monthly_data.loc[0, "unit_price"] = -50

    with pytest.raises(ValueError):
        forecast_sales(monthly_data)


def test_invalid_status(monthly_data):

    monthly_data.loc[0, "status"] = "unknown"

    with pytest.raises(ValueError):
        forecast_sales(monthly_data)


def test_no_completed_orders(monthly_data):

    monthly_data["status"] = "cancelled"

    with pytest.raises(ValueError):
        forecast_sales(monthly_data)


def test_exclude_current_month(monthly_data):

    monthly_data.loc[3] = [
        "2025-04-02",
        1,
        5000,
        "completed"
    ]

    result = forecast_sales(
        monthly_data,
        today="2025-04-15"
    )

    assert result["excluded_current_month"] is True
    assert result["starting_revenue"] == 110.33


# ==========================================
# DATA COVERAGE
# ==========================================

@pytest.mark.parametrize(
    "months,expected",
    [
        (0, "Very limited"),
        (1, "Limited"),
        (2, "Limited"),
        (3, "Moderate"),
        (5, "Moderate"),
        (6, "Good"),
        (11, "Good"),
        (12, "Extensive"),
        (24, "Extensive")
    ]
)
def test_coverage_classification(months, expected):

    assert get_coverage(months) == expected


# ==========================================
# LIMITED HISTORICAL DATA
# ==========================================

def test_limited_history_warning(coffee):

    result = forecast_sales(coffee)

    assert result["requires_confirmation"] is True


def test_limited_history_coverage(coffee):

    result = forecast_sales(coffee)

    assert result["coverage"] == "Very limited"


def test_observed_days(coffee):

    result = forecast_sales(coffee)

    assert result["days"] == 3


def test_cancelled_orders_excluded(coffee):

    result = forecast_sales(coffee)

    assert result["sample_revenue"] == 48.0


def test_monthly_extrapolation(coffee):

    result = forecast_sales(coffee)

    assert result["suggested_revenue"] == 480.0


def test_disclaimer_present(coffee):

    result = forecast_sales(coffee)

    assert len(result["disclaimer"]) > 50


def test_no_projections_before_confirmation(coffee):

    result = forecast_sales(coffee)

    assert "projections" not in result


def test_estimate_requires_acknowledgement(coffee):

    result = forecast_sales(
        coffee,
        monthly_estimate=480
    )

    assert result["requires_confirmation"] is True


def test_acknowledgement_requires_estimate(coffee):

    result = forecast_sales(
        coffee,
        acknowledged=True
    )

    assert result["requires_confirmation"] is True


def test_confirmed_limited_forecast(coffee):

    result = forecast_sales(
        coffee,
        acknowledged=True,
        monthly_estimate=480
    )

    assert result["requires_confirmation"] is False
    assert result["starting_revenue"] == 480

    assert (
        result["cumulative_revenue"]["expected"]
        == 3428.17
    )


def test_custom_monthly_estimate(coffee):

    result = forecast_sales(
        coffee,
        acknowledged=True,
        monthly_estimate=600
    )

    assert result["starting_revenue"] == 600

    assert (
        result["cumulative_revenue"]["expected"]
        == 4285.21
    )


def test_negative_monthly_estimate(coffee):

    with pytest.raises(ValueError):

        forecast_sales(
            coffee,
            acknowledged=True,
            monthly_estimate=-100
        )


def test_no_trend_with_insufficient_history(coffee):

    result = forecast_sales(
        coffee,
        acknowledged=True,
        monthly_estimate=480
    )

    assert "trend" not in result["growth_rates"]
    assert result["historical_monthly_growth"] is None


def test_two_month_confirmation(monthly_data):

    monthly_data.loc[2, "order_date"] = "2025-02-28"

    result = forecast_sales(monthly_data)

    assert result["covered_months"] == 2
    assert result["requires_confirmation"] is True

    confirmed = forecast_sales(
        monthly_data,
        acknowledged=True
    )

    assert confirmed["requires_confirmation"] is False
    assert confirmed["starting_revenue"] == 165.50


def test_extensive_history_no_warning(electronics):

    result = forecast_sales(electronics)

    assert result["requires_confirmation"] is False
    assert result["limited_history"] is False


# ==========================================
# FASTAPI ENDPOINT TESTS
# ==========================================

def test_forecast_api_electronics():

    response = client.post(
        "/analyze/forecast",
        data={
            "example": "electronics"
        }
    )

    assert response.status_code == 200

    result = response.json()

    assert result["covered_months"] == 24
    assert result["starting_revenue"] == 17567.80
    assert result["requires_confirmation"] is False


def test_forecast_api_custom_settings():

    response = client.post(
        "/analyze/forecast",
        data={
            "example": "electronics",
            "months": 12,
            "conservative_rate": 0,
            "expected_rate": 3,
            "optimistic_rate": 7
        }
    )

    assert response.status_code == 200

    result = response.json()

    assert result["forecast_months"] == 12
    assert len(result["projections"]) == 13
    assert result["growth_rates"]["expected"] == 3


def test_forecast_api_coffee(monkeypatch, coffee):

    monkeypatch.setattr(
        "api.get_coffee_forecast_data",
        lambda: coffee
    )

    response = client.post(
        "/analyze/forecast",
        data={
            "example": "coffee"
        }
    )

    assert response.status_code == 200

    result = response.json()

    assert result["requires_confirmation"] is True
    assert result["suggested_revenue"] == 480


def test_forecast_api_coffee_confirmed(
    monkeypatch,
    coffee
):

    monkeypatch.setattr(
        "api.get_coffee_forecast_data",
        lambda: coffee
    )

    response = client.post(
        "/analyze/forecast",
        data={
            "example": "coffee",
            "acknowledged": "true",
            "monthly_estimate": 480
        }
    )

    assert response.status_code == 200

    result = response.json()

    assert result["requires_confirmation"] is False
    assert result["starting_revenue"] == 480


def test_forecast_api_missing_dataset():

    response = client.post(
        "/analyze/forecast"
    )

    assert response.status_code == 400


def test_forecast_api_unknown_dataset():

    response = client.post(
        "/analyze/forecast",
        data={
            "example": "unknown"
        }
    )

    assert response.status_code == 400


def test_forecast_api_invalid_months():

    response = client.post(
        "/analyze/forecast",
        data={
            "example": "electronics",
            "months": 50
        }
    )

    assert response.status_code == 422


def test_forecast_api_invalid_growth():

    response = client.post(
        "/analyze/forecast",
        data={
            "example": "electronics",
            "expected_rate": 200
        }
    )

    assert response.status_code == 422


def test_forecast_api_invalid_order():

    response = client.post(
        "/analyze/forecast",
        data={
            "example": "electronics",
            "conservative_rate": 20,
            "expected_rate": 10,
            "optimistic_rate": 5
        }
    )

    assert response.status_code == 400


def test_forecast_api_uploaded_csv():

    csv_content = (
        "Date,Units,Price,Status\n"
        "2025-01-01,1,100,completed\n"
        "2025-02-01,1,110,completed\n"
        "2025-03-31,1,121,completed\n"
    )

    mappings = {
        "mappings": [
            {
                "original_column": "Date",
                "standard_column": "order_date"
            },
            {
                "original_column": "Units",
                "standard_column": "quantity"
            },
            {
                "original_column": "Price",
                "standard_column": "unit_price"
            },
            {
                "original_column": "Status",
                "standard_column": "status"
            }
        ]
    }

    response = client.post(
        "/analyze/forecast",
        files={
            "file": (
                "sales.csv",
                csv_content.encode(),
                "text/csv"
            )
        },
        data={
            "mappings": json.dumps(mappings),
            "months": 6
        }
    )

    assert response.status_code == 200

    result = response.json()

    assert result["starting_revenue"] == 110.33
    assert result["historical_monthly_growth"] == 10.0


def test_forecast_api_missing_mappings():

    response = client.post(
        "/analyze/forecast",
        files={
            "file": (
                "sales.csv",
                b"Date,Units\n2025-01-01,5",
                "text/csv"
            )
        }
    )

    assert response.status_code == 400


def test_forecast_api_conflicting_inputs():

    response = client.post(
        "/analyze/forecast",
        data={
            "example": "electronics"
        },
        files={
            "file": (
                "sales.csv",
                b"Date,Units\n2025-01-01,5",
                "text/csv"
            )
        }
    )

    assert response.status_code == 400