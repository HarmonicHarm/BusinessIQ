import csv
import random
import calendar

from pathlib import Path


# Reproducible random data
rng = random.Random(1729)


# Product name, unit cost, selling price
products = [
    ("Wireless Mouse", 12, 30),
    ("Mechanical Keyboard", 45, 90),
    ("USB-C Cable", 3, 12),
    ("Laptop Stand", 15, 35),
    ("Bluetooth Speaker", 25, 60),
    ("Webcam", 20, 45),
    ("Travel Charger", 11, 24),
    ("HDMI Cable", 4, 14),
    ("Earbuds", 29, 55),
    ("Monitor Arm", 35, 69),
    ("Laptop Sleeve", 7, 20),
    ("USB Hub", 13, 30),
    ("Phone Stand", 4, 12),
    ("Power Bank", 18, 39),
    ("Desk Mat", 6, 18),
    ("Docking Station", 68, 94),
    ("Portable SSD", 62, 89),
    ("Headset", 27, 49),
    ("Card Reader", 5, 16),
    ("Cable Clips", 1, 6)
]


# Monthly seasonal demand multipliers
seasonality = [
    0.86,  # January
    0.85,  # February
    0.98,  # March
    1.00,  # April
    0.99,  # May
    0.94,  # June
    0.91,  # July
    1.18,  # August
    1.14,  # September
    1.05,  # October
    1.45,  # November
    1.56   # December
]


TOTAL_ORDERS = 4000
TOTAL_MONTHS = 24


def generate_dataset():

    # Add gradual business growth
    monthly_weights = [
        seasonality[i % 12] * (1 + 0.015 * i)
        for i in range(TOTAL_MONTHS)
    ]

    # Distribute orders across months
    monthly_orders = [
        round(TOTAL_ORDERS * weight / sum(monthly_weights))
        for weight in monthly_weights
    ]

    # Correct rounding differences
    monthly_orders[-1] += TOTAL_ORDERS - sum(monthly_orders)

    # Save inside the existing backend data folder
    output_path = (
        Path(__file__).parent
        / "data"
        / "electronics.csv"
    )

    output_path.parent.mkdir(parents=True, exist_ok=True)

    order_number = 0
    row_count = 0

    with open(
        output_path,
        "w",
        newline="",
        encoding="utf-8"
    ) as file:

        writer = csv.writer(file)

        writer.writerow([
            "order_id",
            "product_id",
            "product_name",
            "quantity",
            "unit_price",
            "unit_cost",
            "order_date",
            "status"
        ])

        for i, order_count in enumerate(monthly_orders):

            year = 2024 + i // 12
            month = i % 12 + 1

            days_in_month = calendar.monthrange(
                year,
                month
            )[1]

            # Randomly distribute orders throughout the month
            days = sorted(
                [1, days_in_month]
                + rng.choices(
                    range(1, days_in_month + 1),
                    k=order_count - 2
                )
            )

            for day in days:

                order_number += 1

                order_id = f"INV{order_number:05}"

                order_date = (
                    f"{year}-{month:02}-{day:02}"
                )

                # Order completion probabilities
                status = rng.choices(
                    ["completed", "cancelled", "refunded"],
                    weights=[93, 5, 2]
                )[0]

                # Different product popularity levels
                product_weights = [
                    12, 6, 19, 7, 5,
                    8 - i * 0.27,
                    6, 5, 6, 3, 5,
                    4 + i * 0.27,
                    2, 5, 4, 2, 3, 4, 4, 7
                ]

                # Number of distinct products per order
                items_per_order = rng.choices(
                    [1, 2, 3, 4],
                    weights=[40, 35, 20, 5]
                )[0]

                for _ in range(items_per_order):

                    product_index = rng.choices(
                        range(len(products)),
                        weights=product_weights
                    )[0]

                    # Prevent duplicate products in one order
                    product_weights[product_index] = 0

                    name, cost, price = products[product_index]

                    product_id = f"P{product_index + 1:02}"

                    # Increased discounts during Black Friday
                    discount_probability = (
                        0.47 if month == 11 else 0.12
                    )

                    discounted = (
                        rng.random() < discount_probability
                    )

                    selling_price = (
                        price * 0.85 if discounted else price
                    )

                    quantity = rng.choices(
                        [1, 2, 3],
                        weights=[79, 17, 4]
                    )[0]

                    writer.writerow([
                        order_id,
                        product_id,
                        name,
                        quantity,
                        f"{selling_price:.2f}",
                        cost,
                        order_date,
                        status
                    ])

                    row_count += 1

    print("Dataset generated successfully")
    print(f"File: {output_path}")
    print(f"Products: {len(products)}")
    print(f"Orders: {order_number}")
    print(f"Transaction rows: {row_count}")
    print(f"Months: {TOTAL_MONTHS}")


if __name__ == "__main__":
    generate_dataset()