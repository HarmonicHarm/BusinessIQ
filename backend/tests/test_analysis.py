from analysis import analyze_business
import pandas as pd
import pytest

def test_revenue():
    results = analyze_business()
    assert results["revenue"] == 48

def test_cogs():
    results = analyze_business()
    assert results["cogs"] == 18

def test_gross_profit():
    results = analyze_business()
    assert results["gross_profit"] == 30

def test_gross_margin():
    results = analyze_business()
    assert results["gross_margin"] == 62.5

def test_completed_orders():
    results = analyze_business()
    assert results["completed_orders"] == 2

def test_units_sold():
    results = analyze_business()
    assert results["units_sold"] == 6

def test_duplicate_order_id():
    orders = pd.read_csv("data/orders.csv")

    invalid_orders = pd.concat(
        [orders, orders.iloc[[0]]],
        ignore_index=True
    )

    with pytest.raises(ValueError, match="Duplicate order IDs"):
        analyze_business(orders=invalid_orders)

def test_unknown_product():
    items = pd.read_csv("data/order_items.csv")
    items.loc[0, "product_id"] = "UNKNOWN"

    with pytest.raises(ValueError, match="unknown product"):
        analyze_business(order_items=items)