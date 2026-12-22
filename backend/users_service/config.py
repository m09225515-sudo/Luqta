
import os
from dotenv import load_dotenv


load_dotenv()

SECRET_KEY = os.getenv("LUQTA_SECRET_KEY")

if not SECRET_KEY:
    raise RuntimeError("LUQTA_SECRET_KEY is missing from the .env file")

ALGORITHM = "HS256"

ACCESS_TOKEN_EXPIRE_MINUTES = 15
REFRESH_TOKEN_EXPIRE_DAYS = 7

COOKIE_SECURE = False
COOKIE_SAMESITE = "lax"

ACCESS_COOKIE_NAME = "luqta_access"
REFRESH_COOKIE_NAME = "luqta_refresh"
