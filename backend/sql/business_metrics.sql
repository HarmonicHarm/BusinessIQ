SELECT
    SUM(oi.quantity * oi.unit_price) AS revenue,

    SUM(oi.quantity * p.unit_cost) AS cogs,

    SUM(oi.quantity * (oi.unit_price - p.unit_cost)) AS gross_profit,

    ROUND(
        100.0 * SUM(oi.quantity * (oi.unit_price - p.unit_cost))
        / NULLIF(SUM(oi.quantity * oi.unit_price), 0),
        2
    ) AS gross_margin,

    COUNT(DISTINCT o.order_id) AS completed_orders,

    SUM(oi.quantity) AS units_sold

FROM orders AS o
JOIN order_items AS oi
    ON o.order_id = oi.order_id
JOIN products AS p
    ON oi.product_id = p.product_id
WHERE o.status = 'completed';