
import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv


PROJECT_DIR = Path(__file__).resolve().parents[2]
load_dotenv(PROJECT_DIR / ".env")

DATABASE_URL = os.getenv("DATABASE_URL_DOCKER") or os.getenv("DATABASE_URL")

if not DATABASE_URL:
    raise RuntimeError(
        "DATABASE_URL or DATABASE_URL_DOCKER is missing from the .env file"
    )


def get_connection():
    return psycopg.connect(DATABASE_URL)

