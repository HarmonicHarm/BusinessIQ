import pandas as pd

def analyze_business(products=None, orders=None, order_items=None):
    if products is None:
        products = pd.read_csv("data/products.csv")

    if orders is None:
        orders = pd.read_csv("data/orders.csv")

    if order_items is None:
        order_items = pd.read_csv("data/order_items.csv")

    """
    print(products)
    print(orders)
    print(order_items)
    """

    if products["product_id"].duplicated().any():
        raise ValueError("Duplicate product IDs found")

    if orders["order_id"].duplicated().any():
        raise ValueError("Duplicate order IDs found")

    if not order_items["product_id"].isin(products["product_id"]).all():
        raise ValueError("Order item references an unknown product")

    if not order_items["order_id"].isin(orders["order_id"]).all():
        raise ValueError("Order item references an unknown order")

    completed_orders = orders[orders["status"] == "completed"]

    sales = completed_orders.merge(order_items, on="order_id")

    sales["revenue"] = sales["quantity"] * sales["unit_price"]

    total_revenue = sales["revenue"].sum()

    print("Total Revenue:", total_revenue)

    sales = sales.merge(products, on="product_id")

    sales["cogs"] = sales["quantity"] * sales["unit_cost"]

    total_cogs = sales["cogs"].sum()

    gross_profit = total_revenue - total_cogs

    gross_margin = (gross_profit / total_revenue) * 100 if total_revenue else 0

    completed_order_count = len(completed_orders)
    units_sold = sales["quantity"].sum()

    """
    print("Revenue:", total_revenue)
    print("COGS:", total_cogs)
    print("Gross Profit:", gross_profit)
    print("Gross Margin:", round(gross_margin, 2), "%")
    """
    
    return {
    "revenue": total_revenue,
    "cogs": total_cogs,
    "gross_profit": gross_profit,
    "gross_margin": gross_margin,
    "completed_orders": completed_order_count,
    "units_sold": units_sold
    }


if __name__ == "__main__":
    results = analyze_business()
    print(results)