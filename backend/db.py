import os
import psycopg

def get_business_metrics():
    with psycopg.connect(
        host=os.getenv("PGHOST", "localhost"),
        port=int(os.getenv("PGPORT", "5432")),
        dbname=os.getenv("PGDATABASE", "businessiq"),
        user=os.getenv("PGUSER", "postgres"),
        password=os.environ["PGPASSWORD"],
        sslmode=os.getenv("PGSSLMODE", "prefer")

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