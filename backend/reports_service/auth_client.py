
import os

import httpx


USERS_SERVICE_URL = os.getenv(
    "USERS_SERVICE_URL",
    "http://localhost:8001"
)


def verify_user(access_token: str):
    try:
        response = httpx.get(
            f"{USERS_SERVICE_URL}/verify-token",
            cookies={"luqta_access": access_token},
            timeout=5.0
        )

        if response.status_code == 401:
            return None

        response.raise_for_status()
        data = response.json()

        if not data.get("authenticated"):
            return None

        return data.get("user_id")

    except httpx.RequestError as exc:
        raise ConnectionError(
            "Users Service is unavailable"
        ) from exc

