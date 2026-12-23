from fastapi import FastAPI, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from db import get_business_metrics, get_dataset
import csv
from ingestion import suggest_mappings, MappingResult

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

@app.get("/metrics")
def metrics():
    return get_business_metrics()

@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "BusinessIQ API",
        "version": "1.2.0"
    }

@app.get("/dataset")
def dataset():
    return get_dataset()

@app.post("/suggest-mappings", response_model=MappingResult)
def map_columns(file: UploadFile):

    if not (file.filename or "").lower().endswith(".csv"):
        raise HTTPException(400, "Please upload a CSV file")

    header = file.file.readline(8193)

    if len(header) > 8192:
        raise HTTPException(400, "CSV header too large")

    if not header:
        raise HTTPException(400, "Empty CSV file")

    try:
        columns = next(csv.reader(
            [header.decode("utf-8-sig")],
            strict=True
        ))

        if len(columns) > 100:
            raise HTTPException(400, "Maximum 100 columns")

        return suggest_mappings(columns)

    except (UnicodeDecodeError, csv.Error, ValueError):
        raise HTTPException(400, "Invalid CSV or column mapping")