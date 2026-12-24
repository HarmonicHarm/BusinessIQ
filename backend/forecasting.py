import math
import json

from datetime import date

import pandas as pd


# Generate monthly revenue projections
def forecast_revenue(
    starting_revenue: float,
    months: int = 6,
    conservative_rate: float = -5,
    expected_rate: float = 5,
    optimistic_rate: float = 10,
    *,
    trend=None
) -> dict:

    # Validate starting revenue
    if (
        not math.isfinite(starting_revenue)
        or starting_revenue < 0
    ):
        raise ValueError(
            "Enter a valid nonnegative monthly revenue."
        )

    # Validate forecast duration
    if type(months) is not int or not 1 <= months <= 24:
        raise ValueError(
            "Forecast duration must be between 1 and 24 months."
        )

    # Validate growth rates
    if not (
        -100
        <= conservative_rate
        <= expected_rate
        <= optimistic_rate
        <= 100
    ):
        raise ValueError(
            "Use ascending growth rates between -100% and 100%."
        )

    # Define scenarios
    growth_rates = {
        "conservative": conservative_rate,
        "expected": expected_rate,
        "optimistic": optimistic_rate
    }

    # Add historical trend when available
    if trend is not None:
        growth_rates["trend"] = trend

    # Generate monthly projections
    projections = []

    for month in range(months + 1):

        monthly_result = {
            "month": month
        }

        for scenario, rate in growth_rates.items():

            projected_revenue = (
                starting_revenue
                * (1 + rate / 100) ** month
            )

            if not math.isfinite(projected_revenue):
                raise ValueError(
                    "Projected revenue is too large."
                )

            monthly_result[scenario] = round(
                projected_revenue,
                2
            )

        projections.append(monthly_result)

    # Calculate cumulative future revenue
    cumulative_revenue = {}

    for scenario in growth_rates:

        total = sum(
            row[scenario]
            for row in projections[1:]
        )

        if not math.isfinite(total):
            raise ValueError("Forecast total is too large.")

        cumulative_revenue[scenario] = round(total, 2)

    # Calculate final month revenue
    final_month_revenue = {
        scenario: projections[-1][scenario]
        for scenario in growth_rates
    }

    return {
        "starting_revenue": round(starting_revenue, 2),
        "forecast_months": months,
        "growth_rates": growth_rates,
        "projections": projections,
        "cumulative_revenue": cumulative_revenue,
        "final_month_revenue": final_month_revenue
    }


# Determine historical data coverage
def get_coverage(month_count):

    if month_count == 0:
        return "Very limited"

    if month_count < 3:
        return "Limited"

    if month_count < 6:
        return "Moderate"

    if month_count < 12:
        return "Good"

    return "Extensive"


# Generate appropriate forecasting disclaimer
def get_disclaimer(month_count, days):

    if month_count == 0:

        return (
            f"This dataset spans only {days} calendar days "
            "without a fully covered historical month. "
            "Monthly revenue has been estimated from the "
            "available transaction data. This estimate may "
            "be significantly inaccurate. Seasonal changes, "
            "unusual transactions and business fluctuations "
            "are not accounted for. Review the starting "
            "monthly revenue before proceeding. "
            "Use these projections for exploratory purposes only."
        )

    if month_count < 3:

        return (
            f"This forecast uses only {month_count} covered "
            "months of historical data. The available history "
            "may be insufficient to establish a reliable "
            "revenue baseline. Projections may be significantly "
            "inaccurate. Use these results for exploratory "
            "purposes only."
        )

    return (
        "These projections are based on selected growth "
        "assumptions and historical revenue. Actual business "
        "performance may differ."
    )


# Generate forecasts from transaction data
def forecast_sales(
    df: pd.DataFrame,
    months: int = 6,
    conservative_rate: float = -5,
    expected_rate: float = 5,
    optimistic_rate: float = 10,
    *,
    today=None,
    acknowledged: bool = False,
    monthly_estimate: float | None = None
) -> dict:

    # Validate required columns
    required_columns = {
        "order_date",
        "quantity",
        "unit_price",
        "status"
    }

    missing = sorted(
        required_columns - set(df.columns)
    )

    if missing:
        raise ValueError(
            "Missing required columns: " + ", ".join(missing)
        )

    if df.empty:
        raise ValueError("Dataset is empty.")

    # Validate transaction dates
    dates = pd.to_datetime(
        df["order_date"],
        errors="coerce"
    ).dt.normalize()

    current_date = pd.Timestamp(
        today or date.today()
    ).normalize()

    if dates.isna().any():
        raise ValueError("Invalid order dates.")

    if (dates > current_date).any():
        raise ValueError(
            "Dataset contains future transaction dates."
        )

    # Normalize order statuses
    status = (
        df["status"]
        .astype("string")
        .str.strip()
        .str.lower()
    )

    completed = status.isin([
        "complete",
        "completed"
    ])

    other_statuses = status.isin([
        "cancelled",
        "canceled",
        "pending",
        "refunded"
    ])

    if not (completed | other_statuses).all():
        raise ValueError("Invalid order status.")

    if not completed.any():
        raise ValueError("No completed orders found.")

    # Validate numeric columns
    quantity = pd.to_numeric(
        df["quantity"],
        errors="coerce"
    ).astype(float)

    unit_price = pd.to_numeric(
        df["unit_price"],
        errors="coerce"
    ).astype(float)

    if not (
        (quantity > 0)
        & (quantity % 1 == 0)
        & (unit_price >= 0)
    ).all():
        raise ValueError(
            "Invalid quantities or prices."
        )

    # Calculate revenue
    revenue = quantity * unit_price

    if not revenue.map(math.isfinite).all():
        raise ValueError("Invalid revenue values.")

    # Exclude cancelled, pending and refunded orders
    sales = revenue.where(completed, 0.0)

    # Calculate historical date range
    first_date = dates.min()
    last_date = dates.max()

    days = (last_date - first_date).days + 1

    periods = dates.dt.to_period("M")

    current_month = current_date.to_period("M")

    # Aggregate revenue by month
    monthly_revenue = (
        sales.groupby(periods)
        .sum()
        .sort_index()
    )

    if not monthly_revenue.map(math.isfinite).all():
        raise ValueError("Monthly revenue is too large.")

    # Identify past months covered by the date range
    complete_months = monthly_revenue[
        (
            monthly_revenue.index.start_time
            >= first_date
        )
        & (
            monthly_revenue.index.end_time.normalize()
            <= last_date
        )
        & (
            monthly_revenue.index < current_month
        )
    ]

    month_count = len(complete_months)

    # Check for gaps in historical data
    if month_count > 0:

        expected_months = (
            complete_months.index[-1].ordinal
            - complete_months.index[0].ordinal
            + 1
        )

        if month_count != expected_months:
            raise ValueError(
                "Missing months in historical data. "
                "Please check the uploaded CSV."
            )

        if not (
            completed &
            periods.isin(complete_months.index)
        ).any():
            raise ValueError(
                "No completed sales in covered months."
            )

    # Determine data coverage
    coverage = get_coverage(month_count)

    # Calculate total observed revenue
    sample_revenue = round(
        float(sales.sum()),
        2
    )

    # Calculate starting revenue
    if month_count == 0:

        # Extrapolate using average daily revenue
        starting_revenue = round(
            float(sales.sum()) / days * 30,
            2
        )

        baseline_method = "30-day revenue estimate"

        last_period = last_date.to_period("M")

    else:

        # Use up to three recent covered months
        starting_revenue = round(
            float(complete_months.tail(3).mean()),
            2
        )

        baseline_method = (
            f"Average of last {min(month_count, 3)} "
            "covered months"
        )

        last_period = complete_months.index[-1]

    if not math.isfinite(starting_revenue):
        raise ValueError("Starting revenue is too large.")

    # Calculate historical compound monthly growth
    historical_growth = None

    if month_count >= 3:

        first_revenue = float(
            complete_months.iloc[0]
        )

        last_revenue = float(
            complete_months.iloc[-1]
        )

        if first_revenue > 0:

            ratio = last_revenue / first_revenue

            if math.isfinite(ratio):

                historical_growth = round(
                    (
                        ratio ** (1 / (month_count - 1))
                        - 1
                    ) * 100,
                    2
                )

    # Prepare historical chart data
    history = [
        {
            "period": str(period),
            "revenue": round(float(amount), 2)
        }
        for period, amount in complete_months.items()
    ]

    # Prepare forecast metadata
    metadata = {
        "coverage": coverage,
        "covered_months": month_count,
        "days": days,
        "sample_revenue": sample_revenue,
        "suggested_revenue": starting_revenue,
        "baseline_method": baseline_method,
        "historical_monthly_growth": historical_growth,
        "history": history,
        "excluded_current_month": bool(
            month_count > 0
            and (periods == current_month).any()
        ),
        "disclaimer": get_disclaimer(
            month_count,
            days
        ),
        "limited_history": month_count < 3
    }

    # Require acknowledgement for limited datasets
    if month_count < 3:

        if not acknowledged:

            return {
                **metadata,
                "requires_confirmation": True
            }

        # Require a confirmed estimate for partial months
        if month_count == 0:

            if monthly_estimate is None:

                return {
                    **metadata,
                    "requires_confirmation": True
                }

            if (
                not math.isfinite(monthly_estimate)
                or monthly_estimate < 0
            ):
                raise ValueError(
                    "Invalid monthly revenue estimate."
                )

            starting_revenue = round(
                monthly_estimate,
                2
            )

            metadata["baseline_method"] = (
                "User-confirmed monthly revenue estimate"
            )

    # Prevent extreme historical growth extrapolation
    trend = None

    if (
        historical_growth is not None
        and -100 <= historical_growth <= 100
    ):
        trend = historical_growth

    # Generate projections
    results = forecast_revenue(
        starting_revenue=starting_revenue,
        months=months,
        conservative_rate=conservative_rate,
        expected_rate=expected_rate,
        optimistic_rate=optimistic_rate,
        trend=trend
    )

    # Attach calendar periods
    for projection in results["projections"]:

        projection["period"] = str(
            last_period + projection["month"]
        )

    return {
        **metadata,
        **results,
        "requires_confirmation": False
    }


# Local testing
if __name__ == "__main__":

    from examples import get_electronics_data

    # Test 1: Electronics dataset
    print("\nELECTRONICS STORE")
    print("-----------------")

    electronics = get_electronics_data()

    results = forecast_sales(electronics)

    print("Coverage:", results["coverage"])
    print("Months:", results["covered_months"])
    print("Starting revenue:", results["starting_revenue"])
    print(
        "Historical growth:",
        results["historical_monthly_growth"]
    )

    print(
        json.dumps(
            results["cumulative_revenue"],
            indent=4
        )
    )

    # Test 2: Limited historical data
    print("\nCOFFEE & TEA")
    print("------------")

    coffee = pd.DataFrame({
        "order_date": [
            "2026-10-01",
            "2026-10-01",
            "2026-10-02",
            "2026-10-03"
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

    preview = forecast_sales(coffee)

    print("Coverage:", preview["coverage"])
    print("Days:", preview["days"])
    print("Revenue:", preview["sample_revenue"])
    print("Estimate:", preview["suggested_revenue"])
    print(
        "Confirmation required:",
        preview["requires_confirmation"]
    )

    print("\nDisclaimer:")
    print(preview["disclaimer"])

    # Test 3: User accepts disclaimer
    print("\nCONFIRMED COFFEE FORECAST")
    print("-------------------------")

    confirmed = forecast_sales(
        coffee,
        acknowledged=True,
        monthly_estimate=480
    )

    print(
        json.dumps(
            confirmed["cumulative_revenue"],
            indent=4
        )
    )