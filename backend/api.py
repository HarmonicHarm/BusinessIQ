import csv
import json
from examples import (
    get_electronics_preview,
    get_electronics_metrics
)

from fastapi import FastAPI, UploadFile, HTTPException, Form
from fastapi.middleware.cors import CORSMiddleware
from pydantic import ValidationError

from db import get_business_metrics, get_dataset
from ingestion import suggest_mappings, MappingResult
from standardization import standardize_data
from uploaded_analysis import analyze_uploaded_business


app = FastAPI()


# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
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

        df = standardize_data(content, mapping_result)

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


# Health check
@app.get("/health")
def health():

    return {
        "status": "ok",
        "service": "BusinessIQ API",
        "version": "1.3.0"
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