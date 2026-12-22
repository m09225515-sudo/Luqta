
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from matching import find_matches
from reports_client import get_reports


app = FastAPI(
    title="Luqta Matching Service",
    description="Lost and Found Matching Service",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5500"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


@app.get("/")
def home():
    return {
        "message": "Luqta Matching Service is running!",
        "service": "matching"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "matching"
    }


@app.get("/matches")
def get_matches():
    try:
        matches = find_matches()

        return {
            "total_matches": len(matches),
            "matches": matches
        }

    except ConnectionError:
        raise HTTPException(
            status_code=503,
            detail="Reports Service is currently unavailable"
        )

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="An error occurred while finding matches"
        )


@app.get("/reports-status")
def reports_status():
    try:
        reports = get_reports()

        return {
            "status": "connected",
            "reports_count": len(reports)
        }

    except ConnectionError:
        raise HTTPException(
            status_code=503,
            detail="Reports Service is currently unavailable"
        )
