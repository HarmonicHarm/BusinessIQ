import pytest
import pandas as pd

from unittest.mock import patch

from ingestion import (
    ColumnMapping,
    MappingResult,
    suggest_mappings
)

from standardization import standardize_data
from uploaded_analysis import analyze_uploaded_business


# --------------------------------------------------
# Shared test data
# --------------------------------------------------

@pytest.fixture
def sample_csv():
    return (
        "Invoice Number,SKU,Item Description,Units Sold,"
        "Selling Price,Purchase Cost,Transaction Date,"
        "Order Status,Customer Email\n"
        "INV001,P1,Coffee,2,10,4,2026-10-01,completed,"
        "alice@example.com\n"
        "INV002,P2,Tea,3,6,2,2026-10-02,completed,"
        "bob@example.com\n"
        "INV003,P1,Coffee,1,10,4,2026-10-03,cancelled,"
        "charlie@example.com\n"
    ).encode("utf-8")


@pytest.fixture
def sample_mappings():

    mappings = {
        "Invoice Number": "order_id",
        "SKU": "product_id",
        "Item Description": "product_name",
        "Units Sold": "quantity",
        "Selling Price": "unit_price",
        "Purchase Cost": "unit_cost",
        "Transaction Date": "order_date",
        "Order Status": "status",
        "Customer Email": "unmapped"
    }

    return MappingResult(
        mappings=[
            ColumnMapping(
                original_column=original,
                standard_column=standard
            )
            for original, standard in mappings.items()
        ]
    )


@pytest.fixture
def standardized_df(sample_csv, sample_mappings):
    return standardize_data(sample_csv, sample_mappings)


# --------------------------------------------------
# AI ingestion tests
# --------------------------------------------------

def test_empty_column_list():

    with pytest.raises(ValueError):
        suggest_mappings([])


def test_duplicate_input_columns():

    with pytest.raises(ValueError):
        suggest_mappings(["Item", "Item", "Price"])


def test_blank_column_name():

    with pytest.raises(ValueError):
        suggest_mappings(["Item", "", "Price"])


def test_invalid_standard_column():

    with pytest.raises(ValueError):
        ColumnMapping(
            original_column="Item",
            standard_column="invented_column"
        )


@patch("ingestion.ChatGoogleGenerativeAI")
def test_ai_mapping_response(mock_llm):

    expected = MappingResult(
        mappings=[
            ColumnMapping(
                original_column="Item",
                standard_column="product_name"
            ),
            ColumnMapping(
                original_column="Qty",
                standard_column="quantity"
            )
        ]
    )

    structured_model = (
        mock_llm.return_value
        .with_structured_output.return_value
    )

    structured_model.invoke.return_value = expected

    result = suggest_mappings(["Item", "Qty"])

    assert result == expected


@patch("ingestion.ChatGoogleGenerativeAI")
def test_ai_invented_column(mock_llm):

    invalid_result = MappingResult(
        mappings=[
            ColumnMapping(
                original_column="Invented Header",
                standard_column="product_name"
            )
        ]
    )

    structured_model = (
        mock_llm.return_value
        .with_structured_output.return_value
    )

    structured_model.invoke.return_value = invalid_result

    with pytest.raises(ValueError):
        suggest_mappings(["Item"])


# --------------------------------------------------
# Standardization tests
# --------------------------------------------------

def test_standardized_column_names(standardized_df):

    expected_columns = [
        "order_id",
        "product_id",
        "product_name",
        "quantity",
        "unit_price",
        "unit_cost",
        "order_date",
        "status"
    ]

    assert list(standardized_df.columns) == expected_columns


def test_unmapped_columns_removed(standardized_df):

    assert "Customer Email" not in standardized_df.columns


def test_row_count_preserved(standardized_df):

    assert len(standardized_df) == 3


def test_numeric_conversion(standardized_df):

    assert pd.api.types.is_numeric_dtype(
        standardized_df["quantity"]
    )

    assert pd.api.types.is_numeric_dtype(
        standardized_df["unit_price"]
    )

    assert pd.api.types.is_numeric_dtype(
        standardized_df["unit_cost"]
    )


def test_date_conversion(standardized_df):

    assert pd.api.types.is_datetime64_any_dtype(
        standardized_df["order_date"]
    )


def test_empty_csv(sample_mappings):

    with pytest.raises(ValueError):
        standardize_data(b"", sample_mappings)


def test_duplicate_standard_mappings(
    sample_csv,
    sample_mappings
):

    sample_mappings.mappings[0].standard_column = "product_id"

    with pytest.raises(ValueError):
        standardize_data(sample_csv, sample_mappings)


def test_invalid_numeric_data(
    sample_csv,
    sample_mappings
):

    invalid_csv = sample_csv.replace(
        b"Coffee,2,",
        b"Coffee,abc,"
    )

    with pytest.raises(ValueError):
        standardize_data(invalid_csv, sample_mappings)


# --------------------------------------------------
# Business Overview tests
# --------------------------------------------------

def test_revenue(standardized_df):

    results = analyze_uploaded_business(standardized_df)

    assert results["revenue"] == 38.00


def test_completed_orders(standardized_df):

    results = analyze_uploaded_business(standardized_df)

    assert results["completed_orders"] == 2


def test_units_sold(standardized_df):

    results = analyze_uploaded_business(standardized_df)

    assert results["units_sold"] == 5


def test_average_order_value(standardized_df):

    results = analyze_uploaded_business(standardized_df)

    assert results["average_order_value"] == 19.00


def test_cost_of_goods_sold(standardized_df):

    results = analyze_uploaded_business(standardized_df)

    assert results["cogs"] == 14.00


def test_gross_profit(standardized_df):

    results = analyze_uploaded_business(standardized_df)

    assert results["gross_profit"] == 24.00


def test_gross_margin(standardized_df):

    results = analyze_uploaded_business(standardized_df)

    assert results["gross_margin"] == pytest.approx(63.16)


def test_cancelled_orders_excluded(standardized_df):

    standardized_df.loc[2, "quantity"] = 1000

    results = analyze_uploaded_business(standardized_df)

    assert results["revenue"] == 38.00
    assert results["units_sold"] == 5


def test_missing_unit_cost(standardized_df):

    df = standardized_df.drop(columns=["unit_cost"])

    results = analyze_uploaded_business(df)

    assert results["revenue"] == 38.00
    assert results["cogs"] is None
    assert results["gross_profit"] is None
    assert results["gross_margin"] is None


# --------------------------------------------------
# Business validation tests
# --------------------------------------------------

def test_missing_required_column(standardized_df):

    df = standardized_df.drop(columns=["quantity"])

    with pytest.raises(ValueError):
        analyze_uploaded_business(df)


def test_negative_quantity(standardized_df):

    standardized_df.loc[0, "quantity"] = -5

    with pytest.raises(ValueError):
        analyze_uploaded_business(standardized_df)


def test_negative_price(standardized_df):

    standardized_df.loc[0, "unit_price"] = -10

    with pytest.raises(ValueError):
        analyze_uploaded_business(standardized_df)


def test_zero_quantity(standardized_df):

    standardized_df.loc[0, "quantity"] = 0

    with pytest.raises(ValueError):
        analyze_uploaded_business(standardized_df)


def test_missing_order_id(standardized_df):

    standardized_df.loc[0, "order_id"] = ""

    with pytest.raises(ValueError):
        analyze_uploaded_business(standardized_df)


def test_unsupported_order_status(standardized_df):

    standardized_df.loc[0, "status"] = "unknown"

    with pytest.raises(ValueError):
        analyze_uploaded_business(standardized_df)


def test_no_completed_orders(standardized_df):

    standardized_df["status"] = "cancelled"

    with pytest.raises(ValueError):
        analyze_uploaded_business(standardized_df)


def test_multiple_items_same_order(standardized_df):

    standardized_df.loc[1, "order_id"] = "INV001"

    results = analyze_uploaded_business(standardized_df)

    assert results["completed_orders"] == 1
    assert results["revenue"] == 38.00
    assert results["average_order_value"] == 38.00


def test_zero_revenue(standardized_df):

    standardized_df["unit_price"] = 0

    results = analyze_uploaded_business(standardized_df)

    assert results["revenue"] == 0
    assert results["gross_margin"] is None