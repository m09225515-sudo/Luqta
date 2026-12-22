
from fastapi import FastAPI, HTTPException, Response, Cookie
from fastapi.middleware.cors import CORSMiddleware

from database import get_connection
from schemas import UserRegister, UserLogin

from user_service import (
    create_user,
    authenticate_user,
    get_user_by_id,
    create_session,
    get_active_session,
    get_active_session_by_id,
    revoke_session
)

from token_service import (
    create_access_token,
    create_refresh_token,
    verify_token,
    hash_refresh_token
)

from config import (
    ACCESS_COOKIE_NAME,
    REFRESH_COOKIE_NAME,
    COOKIE_SECURE,
    COOKIE_SAMESITE,
    ACCESS_TOKEN_EXPIRE_MINUTES,
    REFRESH_TOKEN_EXPIRE_DAYS
)


app = FastAPI(
    title="Luqta Users Service",
    description="User management service for Luqta",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5500"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


def set_auth_cookies(
    response: Response,
    access_token: str,
    refresh_token: str
):
    response.set_cookie(
        key=ACCESS_COOKIE_NAME,
        value=access_token,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite=COOKIE_SAMESITE,
        max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/"
    )

    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite=COOKIE_SAMESITE,
        max_age=REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path="/"
    )


def clear_auth_cookies(response: Response):
    response.delete_cookie(
        key=ACCESS_COOKIE_NAME,
        path="/",
        secure=COOKIE_SECURE,
        httponly=True,
        samesite=COOKIE_SAMESITE
    )

    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        path="/",
        secure=COOKIE_SECURE,
        httponly=True,
        samesite=COOKIE_SAMESITE
    )


@app.get("/")
def home():
    return {
        "message": "Luqta Users Service is running!",
        "service": "users"
    }


@app.get("/health")
def health():
    try:
        conn = get_connection()
        conn.close()

        return {
            "status": "healthy",
            "service": "users",
            "database": "connected"
        }

    except Exception:
        return {
            "status": "unhealthy",
            "service": "users",
            "database": "disconnected"
        }


@app.post("/register", status_code=201)
def register(user: UserRegister):
    try:
        new_user = create_user(
            user.full_name,
            user.email,
            user.password
        )

        return {
            "message": "User registered successfully",
            "user": new_user
        }

    except Exception as error:
        if "unique" in str(error).lower():
            raise HTTPException(
                status_code=409,
                detail="Email already registered"
            )

        raise HTTPException(
            status_code=500,
            detail="Registration failed"
        )


@app.post("/login")
def login(user: UserLogin, response: Response):
    authenticated_user = authenticate_user(
        user.email,
        user.password
    )

    if authenticated_user is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    user_id = authenticated_user["id"]

    refresh_token = create_refresh_token(user_id)
    refresh_token_hash = hash_refresh_token(refresh_token)

    session_id = create_session(
        user_id,
        refresh_token_hash
    )

    access_token = create_access_token(
        user_id,
        session_id
    )

    set_auth_cookies(
        response,
        access_token,
        refresh_token
    )

    return {
        "message": "Login successful",
        "user": authenticated_user
    }


@app.get("/me")
def get_current_user(
    access_token: str = Cookie(
        default=None,
        alias=ACCESS_COOKIE_NAME
    )
):
    if not access_token:
        raise HTTPException(
            status_code=401,
            detail="Not authenticated"
        )

    payload = verify_token(access_token, "access")

    if payload is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired session"
        )

    session_id = payload.get("sid")

    if session_id is None:
        raise HTTPException(
            status_code=401,
            detail="Session information is missing"
        )

    try:
        session = get_active_session_by_id(int(session_id))
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid session information"
        )

    if session is None or str(session["user_id"]) != payload["sub"]:
        raise HTTPException(
            status_code=401,
            detail="Session is expired or revoked"
        )

    user = get_user_by_id(session["user_id"])

    if user is None:
        raise HTTPException(
            status_code=401,
            detail="User not found"
        )

    return {
        "authenticated": True,
        "user": user
    }


@app.get("/verify-token")
def verify_access_token(
    access_token: str = Cookie(
        default=None,
        alias=ACCESS_COOKIE_NAME
    )
):
    if not access_token:
        raise HTTPException(
            status_code=401,
            detail="Access token is missing"
        )

    payload = verify_token(access_token, "access")

    if payload is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token"
        )

    session_id = payload.get("sid")

    if session_id is None:
        raise HTTPException(
            status_code=401,
            detail="Session information is missing"
        )

    try:
        session = get_active_session_by_id(int(session_id))
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid session information"
        )

    if session is None or str(session["user_id"]) != payload["sub"]:
        raise HTTPException(
            status_code=401,
            detail="Session is expired or revoked"
        )

    return {
        "authenticated": True,
        "user_id": session["user_id"]
    }


@app.post("/refresh")
def refresh_session(
    response: Response,
    refresh_token: str = Cookie(
        default=None,
        alias=REFRESH_COOKIE_NAME
    )
):
    if not refresh_token:
        raise HTTPException(
            status_code=401,
            detail="Refresh token is missing"
        )

    payload = verify_token(refresh_token, "refresh")

    if payload is None:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired refresh token"
        )

    old_token_hash = hash_refresh_token(refresh_token)
    session = get_active_session(old_token_hash)

    if session is None:
        raise HTTPException(
            status_code=401,
            detail="Session is expired or revoked"
        )

    if str(session["user_id"]) != payload["sub"]:
        raise HTTPException(
            status_code=401,
            detail="Invalid session owner"
        )

    user = get_user_by_id(session["user_id"])

    if user is None:
        raise HTTPException(
            status_code=401,
            detail="User not found"
        )

    revoke_session(old_token_hash)

    new_refresh_token = create_refresh_token(user["id"])
    new_refresh_token_hash = hash_refresh_token(new_refresh_token)

    new_session_id = create_session(
        user["id"],
        new_refresh_token_hash
    )

    new_access_token = create_access_token(
        user["id"],
        new_session_id
    )

    set_auth_cookies(
        response,
        new_access_token,
        new_refresh_token
    )

    return {
        "message": "Session refreshed successfully",
        "user": user
    }


@app.post("/logout")
def logout(
    response: Response,
    refresh_token: str = Cookie(
        default=None,
        alias=REFRESH_COOKIE_NAME
    )
):
    if refresh_token:
        token_hash = hash_refresh_token(refresh_token)
        revoke_session(token_hash)

    clear_auth_cookies(response)

    return {
        "message": "Logout successful"
    }

