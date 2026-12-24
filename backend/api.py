import csv
import json

import pandas as pd

from fastapi import (
    FastAPI,
    UploadFile,
    HTTPException,
    Form,
    File
)

from fastapi.middleware.cors import CORSMiddleware
from pydantic import ValidationError

from db import (
    get_connection,
    get_business_metrics,
    get_dataset
)

from ingestion import suggest_mappings, MappingResult
from standardization import standardize_data
from uploaded_analysis import analyze_uploaded_business
from forecasting import forecast_sales

from examples import (
    get_electronics_data,
    get_electronics_preview,
    get_electronics_metrics
)


app = FastAPI(
    title="BusinessIQ API",
    version="1.4.0"
)


# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"]
)


# Maximum CSV file size
MAX_FILE_SIZE = 2_000_000


# Validate and read uploaded CSV
def read_csv_file(file: UploadFile):

    if not (file.filename or "").lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a CSV file"
        )

    content = file.file.read(MAX_FILE_SIZE + 1)

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="File exceeds 2 MB"
        )

    if not content:
        raise HTTPException(
            status_code=400,
            detail="Empty CSV file"
        )

    return content


# Validate mappings and standardize uploaded CSV
def process_uploaded_data(
    file: UploadFile,
    mappings: str
):

    content = read_csv_file(file)

    try:

        mapping_result = MappingResult.model_validate_json(
            mappings
        )

        df = standardize_data(
            content,
            mapping_result
        )

        return df

    except ValidationError:

        raise HTTPException(
            status_code=400,
            detail="Invalid mapping format"
        )

    except (ValueError, csv.Error, KeyError):

        raise HTTPException(
            status_code=400,
            detail="Invalid CSV data or column mappings"
        )


# Retrieve Coffee & Tea transactions from PostgreSQL
def get_coffee_forecast_data():

    query = """
        SELECT
            o.order_id,
            o.order_date,
            o.status,
            oi.product_id,
            oi.quantity,
            oi.unit_price
        FROM orders AS o
        INNER JOIN order_items AS oi
            ON o.order_id = oi.order_id
        ORDER BY o.order_date, o.order_id
    """

    with get_connection() as conn:

        with conn.cursor() as cur:

            cur.execute(query)

            columns = [
                column.name
                for column in cur.description
            ]

            rows = cur.fetchall()

    return pd.DataFrame(
        rows,
        columns=columns
    )


# Health check
@app.get("/health")
def health():

    return {
        "status": "ok",
        "service": "BusinessIQ API",
        "version": "1.4.0"
    }


# Example dataset business metrics
@app.get("/metrics")
def metrics(example: str = "coffee"):

    if example == "coffee":
        return get_business_metrics()

    if example == "electronics":
        return get_electronics_metrics()

    raise HTTPException(
        status_code=400,
        detail="Unknown example dataset"
    )


# Example dataset preview
@app.get("/dataset")
def dataset(example: str = "coffee"):

    if example == "coffee":
        return get_dataset()

    if example == "electronics":
        return get_electronics_preview()

    raise HTTPException(
        status_code=400,
        detail="Unknown example dataset"
    )


# AI-powered column mapping
@app.post("/suggest-mappings", response_model=MappingResult)
def map_columns(file: UploadFile):

    content = read_csv_file(file)

    header = content.split(b"\n", 1)[0]

    if len(header) > 8192:
        raise HTTPException(
            status_code=400,
            detail="CSV header too large"
        )

    try:

        columns = next(
            csv.reader(
                [header.decode("utf-8-sig")],
                strict=True
            )
        )

        if len(columns) > 100:
            raise HTTPException(
                status_code=400,
                detail="Maximum 100 columns"
            )

        return suggest_mappings(columns)

    except (ValueError, csv.Error, StopIteration):

        raise HTTPException(
            status_code=400,
            detail="Invalid CSV or column mapping"
        )


# Standardize uploaded dataset
@app.post("/standardize")
def standardize_dataset(
    file: UploadFile,
    mappings: str = Form(...)
):

    df = process_uploaded_data(file, mappings)

    return {
        "row_count": len(df),
        "column_count": len(df.columns),
        "columns": df.columns.tolist(),
        "preview": json.loads(
            df.head(10).to_json(
                orient="records",
                date_format="iso"
            )
        )
    }


# Business Overview for uploaded datasets
@app.post("/analyze/overview")
def uploaded_business_overview(
    file: UploadFile,
    mappings: str = Form(...)
):

    df = process_uploaded_data(file, mappings)

    try:

        results = analyze_uploaded_business(df)

        return results

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


# Revenue forecasting
@app.post("/analyze/forecast")
def revenue_forecast(

    example: str = Form(""),

    file: UploadFile | None = File(None),

    mappings: str | None = Form(None),

    months: int = Form(
        6,
        ge=1,
        le=24
    ),

    conservative_rate: float = Form(
        -5,
        ge=-100,
        le=100
    ),

    expected_rate: float = Form(
        5,
        ge=-100,
        le=100
    ),

    optimistic_rate: float = Form(
        10,
        ge=-100,
        le=100
    ),

    acknowledged: bool = Form(False),

    monthly_estimate: float | None = Form(
        None,
        ge=0,
        allow_inf_nan=False
    )

):

    # Prevent conflicting dataset inputs
    if example and (
        file is not None or mappings is not None
    ):

        raise HTTPException(
            status_code=400,
            detail=(
                "Choose either an example "
                "or an uploaded dataset"
            )
        )

    # Validate scenario ordering
    if not (
        conservative_rate
        <= expected_rate
        <= optimistic_rate
    ):

        raise HTTPException(
            status_code=400,
            detail=(
                "Growth rates must increase from "
                "conservative to optimistic."
            )
        )

    # Electronics example
    if example == "electronics":

        df = get_electronics_data()

    # Coffee & Tea example
    elif example == "coffee":

        df = get_coffee_forecast_data()

    # Unknown example
    elif example:

        raise HTTPException(
            status_code=400,
            detail="Unknown example dataset"
        )

    # Uploaded dataset
    elif file is not None:

        if not mappings:

            raise HTTPException(
                status_code=400,
                detail="Please confirm column mappings first"
            )

        df = process_uploaded_data(
            file,
            mappings
        )

    # No dataset provided
    else:

        raise HTTPException(
            status_code=400,
            detail="Please select a dataset"
        )

    # Generate forecast or disclaimer preview
    try:

        results = forecast_sales(
            df=df,
            months=months,
            conservative_rate=conservative_rate,
            expected_rate=expected_rate,
            optimistic_rate=optimistic_rate,
            acknowledged=acknowledged,
            monthly_estimate=monthly_estimate
        )

        return results

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )