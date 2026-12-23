import csv
import pandas as pd
from io import StringIO
from ingestion import MappingResult


def standardize_data(
    csv_content: bytes,
    mapping_result: MappingResult
) -> pd.DataFrame:

    # Decode uploaded CSV
    content = csv_content.decode("utf-8-sig")

    # Check original headers
    reader = csv.reader(StringIO(content))
    headers = next(reader, None)

    if not headers:
        raise ValueError("Empty CSV file")

    if len(headers) != len(set(headers)):
        raise ValueError("Duplicate CSV headers")

    # Read CSV into a Pandas DataFrame
    df = pd.read_csv(
        StringIO(content),
        dtype=str,
        keep_default_na=False
    )

    if df.empty:
        raise ValueError("CSV contains no data rows")

    # Validate submitted mappings
    original_columns = [
        mapping.original_column
        for mapping in mapping_result.mappings
    ]

    if (
        len(original_columns) != len(headers)
        or set(original_columns) != set(headers)
    ):
        raise ValueError("Mappings do not match CSV headers")

    # Build column renaming dictionary
    column_mapping = {
        mapping.original_column: mapping.standard_column
        for mapping in mapping_result.mappings
        if mapping.standard_column != "unmapped"
    }

    if not column_mapping:
        raise ValueError("No valid columns mapped")

    if len(set(column_mapping.values())) != len(column_mapping):
        raise ValueError("Duplicate standard column mappings")

    # Remove unmapped columns and rename remaining columns
    df = df[list(column_mapping.keys())].rename(
        columns=column_mapping
    )

    # Remove unnecessary whitespace
    for column in df.columns:
        df[column] = df[column].str.strip()

    # Convert numerical columns
    numeric_columns = [
        "quantity",
        "unit_price",
        "unit_cost",
        "starting_stock"
    ]

    for column in numeric_columns:
        if column in df.columns:
            df[column] = pd.to_numeric(
                df[column],
                errors="raise"
            )

    # Standardize dates
    if "order_date" in df.columns:
        df["order_date"] = pd.to_datetime(
            df["order_date"],
            errors="raise"
        )

    # Standardize order status
    if "status" in df.columns:
        df["status"] = df["status"].str.lower()

    return df

if __name__ == "__main__":

    from pathlib import Path
    from ingestion import ColumnMapping

    file_path = Path(__file__).parent / "data" / "test_upload.csv"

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

    result = standardize_data(csv_content, mapping_result)

    print(result.to_string(index=False))

    print("\nData Types:")
    print(result.dtypes)