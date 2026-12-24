import json

import pandas as pd

from uploaded_analysis import analyze_uploaded_business


# Calculate product-level performance
def calculate_product_metrics(sales):

    if "product_name" in sales.columns:
        product_column = "product_name"

    elif "product_id" in sales.columns:
        product_column = "product_id"

    else:
        return None

    grouped = sales.groupby(
        product_column,
        dropna=False
    )

    products = grouped.agg(
        revenue=("revenue", "sum"),
        units_sold=("quantity", "sum"),
        orders=("order_id", "nunique")
    ).reset_index()

    products = products.rename(
        columns={product_column: "product"}
    )

    total_revenue = float(products["revenue"].sum())

    # Calculate revenue contribution
    if total_revenue > 0:

        products["revenue_share"] = (
            products["revenue"]
            / total_revenue
            * 100
        )

    else:

        products["revenue_share"] = 0.0

    # Calculate product profitability
    if "unit_cost" in sales.columns:

        costs = grouped["cogs"].sum().reset_index()

        costs = costs.rename(
            columns={product_column: "product"}
        )

        products = products.merge(
            costs,
            on="product"
        )

        products["gross_profit"] = (
            products["revenue"]
            - products["cogs"]
        )

        products["gross_margin"] = (
            products["gross_profit"]
            / products["revenue"].where(
                products["revenue"] != 0
            )
            * 100
        )

    products = products.round(2)

    # Convert DataFrames into JSON-compatible records
    def records(df):

        return json.loads(
            df.to_json(orient="records")
        )

    result = {

        "product_count": len(products),

        "top_revenue_products": records(
            products.nlargest(5, "revenue")
        ),

        "lowest_revenue_products": records(
            products.nsmallest(5, "revenue")
        ),

        "best_selling_products": records(
            products.nlargest(5, "units_sold")
        ),

        "top_three_revenue_share": round(
            float(
                products.nlargest(
                    3,
                    "revenue"
                )["revenue_share"].sum()
            ),
            2
        )
    }

    if "gross_profit" in products.columns:

        result["most_profitable_products"] = records(
            products.nlargest(5, "gross_profit")
        )

        result["least_profitable_products"] = records(
            products.nsmallest(5, "gross_profit")
        )

        result["highest_margin_products"] = records(
            products.dropna(
                subset=["gross_margin"]
            ).nlargest(5, "gross_margin")
        )

    # Include individual products for smaller datasets
    if len(products) <= 30:

        result["all_products"] = records(
            products.sort_values(
                "revenue",
                ascending=False
            )
        )

    return result


# Calculate monthly performance
def calculate_monthly_metrics(df):

    if "order_date" not in df.columns:
        return None

    df = df.copy()

    df["order_date"] = pd.to_datetime(
        df["order_date"],
        errors="coerce"
    )

    if df["order_date"].isna().any():
        raise ValueError("Invalid order dates")

    df["month"] = (
        df["order_date"]
        .dt.to_period("M")
        .astype(str)
    )

    completed = df[df["status"] == "completed"].copy()

    monthly = completed.groupby("month").agg(
        revenue=("revenue", "sum"),
        orders=("order_id", "nunique"),
        units_sold=("quantity", "sum")
    )

    # Preserve recorded months with zero completed sales
    observed_months = sorted(df["month"].unique())

    monthly = monthly.reindex(
        observed_months,
        fill_value=0
    )

    if "cogs" in completed.columns:

        monthly["cogs"] = (
            completed.groupby("month")["cogs"]
            .sum()
            .reindex(observed_months, fill_value=0)
        )

        monthly["gross_profit"] = (
            monthly["revenue"]
            - monthly["cogs"]
        )

        monthly["gross_margin"] = (
            monthly["gross_profit"]
            / monthly["revenue"].where(
                monthly["revenue"] != 0
            )
            * 100
        )

    monthly["average_order_value"] = (
        monthly["revenue"]
        / monthly["orders"].where(
            monthly["orders"] != 0
        )
    )

    monthly = monthly.round(2).reset_index()

    first_date = df["order_date"].min()
    last_date = df["order_date"].max()

    result = {

        "first_transaction": first_date.strftime(
            "%Y-%m-%d"
        ),

        "last_transaction": last_date.strftime(
            "%Y-%m-%d"
        ),

        "calendar_days": int(
            (last_date - first_date).days + 1
        ),

        "observed_months": len(monthly),

        "monthly_performance": json.loads(
            monthly.tail(24).to_json(
                orient="records"
            )
        )
    }

    # Identify highest and lowest revenue months
    if len(monthly) >= 2:

        best_month = monthly.loc[
            monthly["revenue"].idxmax()
        ]

        worst_month = monthly.loc[
            monthly["revenue"].idxmin()
        ]

        result["best_revenue_month"] = {
            "month": best_month["month"],
            "revenue": float(best_month["revenue"])
        }

        result["lowest_revenue_month"] = {
            "month": worst_month["month"],
            "revenue": float(worst_month["revenue"])
        }

    # Calculate first-to-last observed month growth
    if len(monthly) >= 3:

        first_revenue = float(
            monthly.iloc[0]["revenue"]
        )

        last_revenue = float(
            monthly.iloc[-1]["revenue"]
        )

        if first_revenue > 0:

            result["first_to_last_month_growth"] = round(
                (
                    (last_revenue - first_revenue)
                    / first_revenue
                ) * 100,
                2
            )

        # Revenue volatility
        average_revenue = float(
            monthly["revenue"].mean()
        )

        if average_revenue > 0:

            result["revenue_volatility_percent"] = round(
                float(monthly["revenue"].std())
                / average_revenue
                * 100,
                2
            )

    return result


# Calculate order status statistics
def calculate_order_metrics(df):

    order_statuses = (
        df.groupby("order_id")["status"]
        .nunique()
    )

    if (order_statuses > 1).any():
        raise ValueError(
            "An order has conflicting statuses."
        )

    orders = df.drop_duplicates(
        subset=["order_id"]
    )

    total_orders = len(orders)

    completed = int(
        (orders["status"] == "completed").sum()
    )

    cancelled = int(
        (orders["status"] == "cancelled").sum()
    )

    refunded = int(
        (orders["status"] == "refunded").sum()
    )

    pending = int(
        (orders["status"] == "pending").sum()
    )

    return {
        "total_orders": total_orders,
        "completed_orders": completed,
        "cancelled_orders": cancelled,
        "refunded_orders": refunded,
        "pending_orders": pending,

        "completion_rate": round(
            completed / total_orders * 100,
            2
        ),

        "cancellation_rate": round(
            cancelled / total_orders * 100,
            2
        ),

        "refund_rate": round(
            refunded / total_orders * 100,
            2
        )
    }


# Prepare business statistics for Gemini
def calculate_insight_metrics(
    df: pd.DataFrame
) -> dict:

    # Reuse existing business validation
    overview = analyze_uploaded_business(df)

    df = df.copy()

    # Normalize order statuses
    df["status"] = (
        df["status"]
        .astype("string")
        .str.strip()
        .str.lower()
        .replace({
            "complete": "completed",
            "canceled": "cancelled"
        })
    )

    # Convert numerical columns
    numeric_columns = [
        "quantity",
        "unit_price",
        "unit_cost"
    ]

    for column in numeric_columns:

        if column in df.columns:

            df[column] = pd.to_numeric(
                df[column]
            ).astype(float)

    # Calculate revenue and cost
    df["revenue"] = (
        df["quantity"] * df["unit_price"]
    )

    if "unit_cost" in df.columns:

        df["cogs"] = (
            df["quantity"] * df["unit_cost"]
        )

    sales = df[
        df["status"] == "completed"
    ].copy()

    # Generate analytical components
    products = calculate_product_metrics(sales)

    monthly = calculate_monthly_metrics(df)

    orders = calculate_order_metrics(df)

    # Identify limitations
    limitations = []

    if products is None:

        limitations.append(
            "Product-level analysis is unavailable."
        )

    if "unit_cost" not in df.columns:

        limitations.append(
            "Profitability analysis is unavailable "
            "because unit costs are missing."
        )

    if monthly is None:

        limitations.append(
            "Time-based analysis is unavailable."
        )

    elif monthly["observed_months"] < 3:

        limitations.append(
            "Very limited historical data. "
            "Avoid drawing conclusions about long-term trends."
        )

    elif monthly["observed_months"] < 12:

        limitations.append(
            "Less than one year of observed data. "
            "Seasonality cannot be reliably established."
        )

    if orders["total_orders"] < 30:

        limitations.append(
            "Small order sample. Findings may not "
            "represent normal business performance."
        )

    limitations.append(
        "Gross profit excludes operating expenses, "
        "taxes and other overhead."
    )

    limitations.append(
        "Transaction dates may cover partial months. "
        "Missing months may represent missing data."
    )

    return {
        "business_overview": overview,
        "order_analysis": orders,
        "product_analysis": products,
        "time_analysis": monthly,
        "data_limitations": limitations
    }


# Local testing
if __name__ == "__main__":

    from examples import get_electronics_data

    df = get_electronics_data()

    results = calculate_insight_metrics(df)

    print("\nBUSINESS OVERVIEW")
    print("-----------------")

    print(json.dumps(
        results["business_overview"],
        indent=4
    ))

    print("\nORDER ANALYSIS")
    print("--------------")

    print(json.dumps(
        results["order_analysis"],
        indent=4
    ))

    print("\nMOST PROFITABLE PRODUCTS")
    print("------------------------")

    print(json.dumps(
        results["product_analysis"][
            "most_profitable_products"
        ],
        indent=4
    ))

    print("\nBEST REVENUE MONTH")
    print("------------------")

    print(json.dumps(
        results["time_analysis"][
            "best_revenue_month"
        ],
        indent=4
    ))

    print("\nDATA LIMITATIONS")
    print("----------------")

    print(json.dumps(
        results["data_limitations"],
        indent=4
    ))