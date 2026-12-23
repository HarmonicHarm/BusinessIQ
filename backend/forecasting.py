import math


def forecast_revenue(
    starting_revenue: float,
    months: int = 6,
    conservative_rate: float = -5,
    expected_rate: float = 5,
    optimistic_rate: float = 10
) -> dict:

    # Validate starting revenue
    if not math.isfinite(starting_revenue):
        raise ValueError("Invalid starting revenue")

    if starting_revenue < 0:
        raise ValueError("Revenue cannot be negative")

    # Validate forecast duration
    if not isinstance(months, int) or not 1 <= months <= 24:
        raise ValueError(
            "Forecast duration must be between 1 and 24 months"
        )

    # Define growth scenarios
    growth_rates = {
        "conservative": conservative_rate,
        "expected": expected_rate,
        "optimistic": optimistic_rate
    }

    # Validate growth rates
    for scenario, rate in growth_rates.items():

        if not math.isfinite(rate):
            raise ValueError(
                f"Invalid growth rate for {scenario}"
            )

        if rate < -100 or rate > 100:
            raise ValueError(
                "Growth rates must be between -100% and 100%"
            )

    if not conservative_rate <= expected_rate <= optimistic_rate:
        raise ValueError(
            "Growth scenarios must be in ascending order"
        )

    # Calculate monthly projections
    projections = []

    for month in range(months + 1):

        monthly_result = {
            "month": month
        }

        for scenario, rate in growth_rates.items():

            projected_revenue = (
                starting_revenue *
                (1 + rate / 100) ** month
            )

            if not math.isfinite(projected_revenue):
                raise ValueError("Projected revenue is too large")

            monthly_result[scenario] = round(
                projected_revenue,
                2
            )

        projections.append(monthly_result)

    # Calculate cumulative future revenue
    cumulative_revenue = {}

    for scenario in growth_rates:

        total = sum(
            month[scenario]
            for month in projections[1:]
        )

        cumulative_revenue[scenario] = round(total, 2)

    # Final forecast summary
    final_month = projections[-1]

    return {
        "starting_revenue": round(starting_revenue, 2),
        "forecast_months": months,
        "growth_rates": growth_rates,
        "projections": projections,
        "cumulative_revenue": cumulative_revenue,
        "final_month_revenue": {
            "conservative": final_month["conservative"],
            "expected": final_month["expected"],
            "optimistic": final_month["optimistic"]
        }
    }


# Local testing
if __name__ == "__main__":

    import json

    results = forecast_revenue(
        starting_revenue=10000,
        months=6,
        conservative_rate=-5,
        expected_rate=5,
        optimistic_rate=10
    )

    print(json.dumps(results, indent=4))