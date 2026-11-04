from db import get_business_metrics

def test_database_metrics():
    results = get_business_metrics()

    assert results["revenue"] == 48
    assert results["gross_profit"] == 30
    assert results["completed_orders"] == 2