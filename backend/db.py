import os
import psycopg

def get_connection():
    return psycopg.connect(
        host=os.getenv("PGHOST", "localhost"),
        port=int(os.getenv("PGPORT", "5432")),
        dbname=os.getenv("PGDATABASE", "businessiq"),
        user=os.getenv("PGUSER", "postgres"),
        password=os.environ["PGPASSWORD"],
        sslmode=os.getenv("PGSSLMODE", "prefer")
    )

def get_business_metrics():
    with get_connection() as conn:

        with conn.cursor() as cur:
            from pathlib import Path

            query = (
                Path(__file__).resolve().parent / "sql" / "business_metrics.sql"
            ).read_text()

            cur.execute(query)

            columns = [column.name for column in cur.description]
            results = dict(zip(columns, cur.fetchone()))

            print(results)
    return results

def get_dataset():
    dataset = {}

    with get_connection() as conn:
        with conn.cursor() as cur:
            for table in ["products", "orders", "order_items"]:
                cur.execute(f"SELECT COUNT(*) FROM {table}")
                count = cur.fetchone()[0]

                cur.execute(f"SELECT * FROM {table} LIMIT 10")

                columns = [col.name for col in cur.description]
                rows = cur.fetchall()

                dataset[table] = {
                    "count": count,
                    "columns": columns,
                    "rows": rows
                }

    return dataset

if __name__ == "__main__":
    metrics = get_business_metrics()
    print(metrics)