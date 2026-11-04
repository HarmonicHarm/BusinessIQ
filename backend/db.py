import os
import psycopg

def get_business_metrics():
    with psycopg.connect(
        host="localhost",
        port=5432,
        dbname="businessiq",
        user="postgres",
        password=os.environ["PGPASSWORD"]
    ) as conn:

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

if __name__ == "__main__":
    metrics = get_business_metrics()
    print(metrics)