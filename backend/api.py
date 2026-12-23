from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from db import get_business_metrics, get_dataset

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["GET"],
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
        "version": "1.1.0"
    }

@app.get("/dataset")
def dataset():
    return get_dataset()