
import os

import httpx


REPORTS_SERVICE_URL = os.getenv(
    "REPORTS_SERVICE_URL",
    "http://localhost:8002"
)


def get_reports():
    try:
        response = httpx.get(
            f"{REPORTS_SERVICE_URL}/reports",
            timeout=5.0
        )
        response.raise_for_status()
        data = response.json()
        return data.get("reports", [])

    except httpx.RequestError as exc:
        raise ConnectionError(
            "Reports Service is unavailable"
        ) from exc

    except httpx.HTTPStatusError as exc:
        raise RuntimeError(
            "Reports Service returned an error"
        ) from exc

