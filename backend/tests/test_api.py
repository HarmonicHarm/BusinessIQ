import json

import pytest

from unittest.mock import patch
from fastapi.testclient import TestClient

from api import app
from ingestion import ColumnMapping, MappingResult


client = TestClient(app)


# --------------------------------------------------
# Shared test data
# --------------------------------------------------

@pytest.fixture
def sample_csv():
    return (
        "Invoice,Item,Qty,Price,Cost,Status\n"
        "INV001,Coffee,2,10,4,completed\n"
        "INV002,Tea,3,6,2,completed\n"
        "INV003,Coffee,1,10,4,cancelled\n"
    ).encode("utf-8")


@pytest.fixture
def sample_mappings():

    mappings = {
        "Invoice": "order_id",
        "Item": "product_name",
        "Qty": "quantity",
        "Price": "unit_price",
        "Cost": "unit_cost",
        "Status": "status"
    }

    return {
        "mappings": [
            {
                "original_column": original,
                "standard_column": standard
            }
            for original, standard in mappings.items()
        ]
    }


# --------------------------------------------------
# Health endpoint
# --------------------------------------------------

def test_health_endpoint():

    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["service"] == "BusinessIQ API"


# --------------------------------------------------
# Example dataset endpoints
# --------------------------------------------------

@patch("api.get_business_metrics")
def test_metrics_endpoint(mock_metrics):

    mock_metrics.return_value = {
        "revenue": 48.0,
        "cogs": 18.0,
        "gross_profit": 30.0,
        "gross_margin": 62.5,
        "completed_orders": 2,
        "units_sold": 6
    }

    response = client.get("/metrics")

    assert response.status_code == 200
    assert response.json()["revenue"] == 48.0
    assert response.json()["gross_profit"] == 30.0


@patch("api.get_dataset")
def test_dataset_endpoint(mock_dataset):

    mock_dataset.return_value = {
        "products": {
            "count": 2,
            "columns": ["product_id", "product_name"],
            "rows": [
                ["P1", "Coffee"],
                ["P2", "Tea"]
            ]
        }
    }

    response = client.get("/dataset")

    assert response.status_code == 200
    assert response.json()["products"]["count"] == 2


# --------------------------------------------------
# AI mapping endpoint
# --------------------------------------------------

@patch("api.suggest_mappings")
def test_mapping_endpoint(
    mock_suggest,
    sample_csv,
    sample_mappings
):

    mock_suggest.return_value = MappingResult(
        mappings=[
            ColumnMapping(**mapping)
            for mapping in sample_mappings["mappings"]
        ]
    )

    response = client.post(
        "/suggest-mappings",
        files={
            "file": ("test.csv", sample_csv, "text/csv")
        }
    )

    assert response.status_code == 200
    assert len(response.json()["mappings"]) == 6

    mock_suggest.assert_called_once_with(
        ["Invoice", "Item", "Qty", "Price", "Cost", "Status"]
    )


# --------------------------------------------------
# Standardization endpoint
# --------------------------------------------------

def test_standardization_endpoint(
    sample_csv,
    sample_mappings
):

    response = client.post(
        "/standardize",
        files={
            "file": ("test.csv", sample_csv, "text/csv")
        },
        data={
            "mappings": json.dumps(sample_mappings)
        }
    )

    result = response.json()

    assert response.status_code == 200
    assert result["row_count"] == 3
    assert result["column_count"] == 6
    assert "quantity" in result["columns"]
    assert "unit_price" in result["columns"]
    assert result["preview"][0]["product_name"] == "Coffee"


# --------------------------------------------------
# Business Overview endpoint
# --------------------------------------------------

def test_uploaded_overview_endpoint(
    sample_csv,
    sample_mappings
):

    response = client.post(
        "/analyze/overview",
        files={
            "file": ("test.csv", sample_csv, "text/csv")
        },
        data={
            "mappings": json.dumps(sample_mappings)
        }
    )

    result = response.json()

    assert response.status_code == 200
    assert result["revenue"] == 38.0
    assert result["completed_orders"] == 2
    assert result["units_sold"] == 5
    assert result["average_order_value"] == 19.0
    assert result["cogs"] == 14.0
    assert result["gross_profit"] == 24.0
    assert result["gross_margin"] == pytest.approx(63.16)


def test_overview_without_cost(
    sample_csv,
    sample_mappings
):

    sample_mappings["mappings"][4]["standard_column"] = "unmapped"

    response = client.post(
        "/analyze/overview",
        files={
            "file": ("test.csv", sample_csv, "text/csv")
        },
        data={
            "mappings": json.dumps(sample_mappings)
        }
    )

    result = response.json()

    assert response.status_code == 200
    assert result["revenue"] == 38.0
    assert result["gross_profit"] is None
    assert result["gross_margin"] is None


# --------------------------------------------------
# Error handling and input validation
# --------------------------------------------------

def test_invalid_file_type():

    response = client.post(
        "/suggest-mappings",
        files={
            "file": ("test.txt", b"invalid", "text/plain")
        }
    )

    assert response.status_code == 400


def test_empty_file():

    response = client.post(
        "/suggest-mappings",
        files={
            "file": ("test.csv", b"", "text/csv")
        }
    )

    assert response.status_code == 400


def test_oversized_file():

    oversized_file = b"A" * 2_000_001

    response = client.post(
        "/suggest-mappings",
        files={
            "file": ("test.csv", oversized_file, "text/csv")
        }
    )

    assert response.status_code == 413


def test_missing_file():

    response = client.post("/suggest-mappings")

    assert response.status_code == 422


def test_invalid_mapping_json(sample_csv):

    response = client.post(
        "/standardize",
        files={
            "file": ("test.csv", sample_csv, "text/csv")
        },
        data={
            "mappings": "invalid JSON"
        }
    )

    assert response.status_code == 400


def test_missing_required_columns(
    sample_csv,
    sample_mappings
):

    sample_mappings["mappings"][2]["standard_column"] = "unmapped"

    response = client.post(
        "/analyze/overview",
        files={
            "file": ("test.csv", sample_csv, "text/csv")
        },
        data={
            "mappings": json.dumps(sample_mappings)
        }
    )

    assert response.status_code == 400
    assert "quantity" in response.json()["detail"]


def test_duplicate_mappings(
    sample_csv,
    sample_mappings
):

    sample_mappings["mappings"][0]["standard_column"] = "quantity"

    response = client.post(
        "/standardize",
        files={
            "file": ("test.csv", sample_csv, "text/csv")
        },
        data={
            "mappings": json.dumps(sample_mappings)
        }
    )

    assert response.status_code == 400