import pandas as pd
import json

from pathlib import Path
from uploaded_analysis import analyze_uploaded_business


DATA_DIRECTORY = Path(__file__).parent / "data"


# Load electronics example dataset
def get_electronics_data():

    file_path = DATA_DIRECTORY / "electronics.csv"

    df = pd.read_csv(
        file_path,
        dtype={
            "order_id": str,
            "product_id": str
        },
        parse_dates=["order_date"]
    )

    return df


# Generate dataset preview
def get_electronics_preview():

    df = get_electronics_data()

    preview = df.head(10).copy()

    preview["order_date"] = (
        preview["order_date"].dt.strftime("%Y-%m-%d")
    )

    return {
        "transactions": {
            "count": len(df),
            "columns": df.columns.tolist(),
            "rows": preview.values.tolist()
        }
    }


# Calculate business metrics
def get_electronics_metrics():

    df = get_electronics_data()

    return analyze_uploaded_business(df)


# Local testing
if __name__ == "__main__":

    df = get_electronics_data()

    print("Electronics Store Dataset")
    print("-------------------------")
    print("Rows:", len(df))
    print("Products:", df["product_id"].nunique())
    print("Orders:", df["order_id"].nunique())
    print("First transaction:", df["order_date"].min())
    print("Last transaction:", df["order_date"].max())

    print("\nBusiness Overview:")

    metrics = get_electronics_metrics()

    print(json.dumps(metrics, indent=4))