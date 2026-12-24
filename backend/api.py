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

from insights import (
    generate_insights,
    BusinessInsights
)

from examples import (
    get_electronics_data,
    get_electronics_preview,
    get_electronics_metrics
)


# ==========================================
# APPLICATION CONFIGURATION
# ==========================================

app = FastAPI(
    title="BusinessIQ API",
    version="1.5.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"]
)


MAX_FILE_SIZE = 2_000_000


# ==========================================
# CSV VALIDATION
# ==========================================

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


# ==========================================
# DATA STANDARDIZATION
# ==========================================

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


# ==========================================
# COFFEE DATASET
# ==========================================

def get_coffee_forecast_data():

    query = """
        SELECT
            o.order_id,
            o.order_date,
            o.status,
            oi.product_id,
            p.product_name,
            oi.quantity,
            oi.unit_price,
            p.unit_cost
        FROM orders AS o

        INNER JOIN order_items AS oi
            ON o.order_id = oi.order_id

        INNER JOIN products AS p
            ON oi.product_id = p.product_id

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


# ==========================================
# SHARED DATASET SELECTION
# ==========================================

def resolve_dataset(
    example: str,
    file: UploadFile | None,
    mappings: str | None
):

    # Prevent conflicting inputs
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

    # Electronics dataset
    if example == "electronics":

        return get_electronics_data()

    # Coffee & Tea dataset
    if example == "coffee":

        return get_coffee_forecast_data()

    # Unknown example
    if example:

        raise HTTPException(
            status_code=400,
            detail="Unknown example dataset"
        )

    # Uploaded CSV
    if file is not None:

        if not mappings:

            raise HTTPException(
                status_code=400,
                detail="Please confirm column mappings first"
            )

        return process_uploaded_data(
            file,
            mappings
        )

    raise HTTPException(
        status_code=400,
        detail="Please select a dataset"
    )


# ==========================================
# HEALTH CHECK
# ==========================================

@app.get("/health")
def health():

    return {
        "status": "ok",
        "service": "BusinessIQ API",
        "version": "1.5.0"
    }


# ==========================================
# EXAMPLE BUSINESS METRICS
# ==========================================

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


# ==========================================
# EXAMPLE DATASET PREVIEW
# ==========================================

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


# ==========================================
# AI COLUMN MAPPING
# ==========================================

@app.post(
    "/suggest-mappings",
    response_model=MappingResult
)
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


# ==========================================
# STANDARDIZE UPLOADED DATA
# ==========================================

@app.post("/standardize")
def standardize_dataset(
    file: UploadFile,
    mappings: str = Form(...)
):

    df = process_uploaded_data(
        file,
        mappings
    )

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


# ==========================================
# UPLOADED BUSINESS OVERVIEW
# ==========================================

@app.post("/analyze/overview")
def uploaded_business_overview(
    file: UploadFile,
    mappings: str = Form(...)
):

    df = process_uploaded_data(
        file,
        mappings
    )

    try:

        return analyze_uploaded_business(df)

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


# ==========================================
# REVENUE FORECASTING
# ==========================================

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

    df = resolve_dataset(
        example,
        file,
        mappings
    )

    try:

        return forecast_sales(
            df=df,
            months=months,
            conservative_rate=conservative_rate,
            expected_rate=expected_rate,
            optimistic_rate=optimistic_rate,
            acknowledged=acknowledged,
            monthly_estimate=monthly_estimate
        )

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


# ==========================================
# AI BUSINESS INSIGHTS
# ==========================================

@app.post(
    "/analyze/insights",
    response_model=BusinessInsights
)
def business_insights(

    example: str = Form(""),

    file: UploadFile | None = File(None),

    mappings: str | None = Form(None),

    question: str = Form(
        "",
        max_length=500
    ),

    ai_consent: bool = Form(False)

):

    # Require acknowledgement for uploaded data
    if file is not None and not ai_consent:

        raise HTTPException(
            status_code=400,
            detail=(
                "Please confirm that your uploaded data "
                "contains no confidential or personal "
                "information and that you agree to send "
                "aggregated statistics to Gemini."
            )
        )

    # Retrieve selected dataset
    df = resolve_dataset(
        example,
        file,
        mappings
    )

    try:

        # Generate structured AI report
        results = generate_insights(
            df=df,
            question=question.strip()
        )

        return results

    except ValidationError:

        raise HTTPException(
            status_code=502,
            detail=(
                "The AI returned an invalid report. "
                "Please try again."
            )
        )

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except RuntimeError:

        raise HTTPException(
            status_code=503,
            detail=(
                "AI insights are temporarily unavailable. "
                "Please try again later."
            )
        )

    except Exception as error:

        # Handle Gemini rate limits
        error_message = str(error).lower()

        if (
            "429" in error_message
            or "resource_exhausted" in error_message
            or "quota exceeded" in error_message
        ):

            raise HTTPException(
                status_code=429,
                detail=(
                    "AI usage limit reached. "
                    "Please try again later. "
                    "Business Overview and Sales Forecast "
                    "remain available."
                )
            )

        # Avoid exposing provider credentials or errors
        raise HTTPException(
            status_code=503,
            detail=(
                "Unable to generate AI insights. "
                "Please try again later."
            )
        )