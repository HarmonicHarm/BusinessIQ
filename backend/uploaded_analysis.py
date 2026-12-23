import pandas as pd
import math


def analyze_uploaded_business(df: pd.DataFrame) -> dict:

    # Minimum required columns
    required_columns = {
        "order_id",
        "quantity",
        "unit_price",
        "status"
    }

    missing_columns = required_columns - set(df.columns)

    if missing_columns:
        raise ValueError(
            "Missing required columns: "
            + ", ".join(sorted(missing_columns))
        )

    df = df.copy()

    # Validate order IDs
    if df["order_id"].isna().any() or (
        df["order_id"].astype(str).str.strip() == ""
    ).any():
        raise ValueError("Missing order IDs")

    # Validate numerical columns
    numeric_columns = ["quantity", "unit_price"]

    if "unit_cost" in df.columns:
        numeric_columns.append("unit_cost")

    for column in numeric_columns:

        df[column] = pd.to_numeric(
            df[column],
            errors="coerce"
        )

        if df[column].isna().any():
            raise ValueError(
                f"Missing or invalid values in {column}"
            )

        if not df[column].map(math.isfinite).all():
            raise ValueError(
                f"Invalid numerical values in {column}"
            )

        if (df[column] < 0).any():
            raise ValueError(
                f"Negative values found in {column}"
            )

    # Validate quantities
    if (df["quantity"] <= 0).any():
        raise ValueError(
            "Quantity must be greater than zero"
        )

    if (df["quantity"] % 1 != 0).any():
        raise ValueError(
            "Quantity must be a whole number"
        )

    # Standardize order status
    df["status"] = (
        df["status"]
        .astype("string")
        .str.strip()
        .str.lower()
    )

    status_mapping = {
        "completed": "completed",
        "complete": "completed",
        "cancelled": "cancelled",
        "canceled": "cancelled",
        "pending": "pending",
        "refunded": "refunded"
    }

    df["status"] = df["status"].map(status_mapping)

    if df["status"].isna().any():
        raise ValueError(
            "Missing or unsupported order status"
        )

    # Filter completed orders
    sales = df[df["status"] == "completed"].copy()

    if sales.empty:
        raise ValueError("No completed orders found")

    # Calculate revenue
    sales["revenue"] = (
        sales["quantity"] * sales["unit_price"]
    )

    total_revenue = float(sales["revenue"].sum())

    # Calculate sales volume
    completed_orders = int(sales["order_id"].nunique())

    units_sold = int(sales["quantity"].sum())

    # Calculate average order value
    average_order_value = total_revenue / completed_orders

    # Profitability metrics are optional
    total_cogs = None
    gross_profit = None
    gross_margin = None

    if "unit_cost" in sales.columns:

        sales["cogs"] = (
            sales["quantity"] * sales["unit_cost"]
        )

        total_cogs = float(sales["cogs"].sum())

        gross_profit = total_revenue - total_cogs

        if total_revenue > 0:
            gross_margin = round(
                (gross_profit / total_revenue) * 100,
                2
            )

    # Return business metrics
    return {
        "revenue": round(total_revenue, 2),
        "completed_orders": completed_orders,
        "units_sold": units_sold,
        "average_order_value": round(average_order_value, 2),
        "cogs": (
            round(total_cogs, 2)
            if total_cogs is not None
            else None
        ),
        "gross_profit": (
            round(gross_profit, 2)
            if gross_profit is not None
            else None
        ),
        "gross_margin": gross_margin
    }


# Local testing
if __name__ == "__main__":

    from pathlib import Path
    from ingestion import ColumnMapping, MappingResult
    from standardization import standardize_data
    import json

    file_path = (
        Path(__file__).parent
        / "data"
        / "test_upload.csv"
    )

    csv_content = file_path.read_bytes()

    test_mappings = {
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

    mapping_result = MappingResult(
        mappings=[
            ColumnMapping(
                original_column=original,
                standard_column=standard
            )
            for original, standard in test_mappings.items()
        ]
    )

    df = standardize_data(csv_content, mapping_result)

    results = analyze_uploaded_business(df)

    print(json.dumps(results, indent=4))