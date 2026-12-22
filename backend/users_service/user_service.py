
from datetime import datetime, timedelta, timezone

from database import get_connection
from security import hash_password, verify_password


def create_user(full_name: str, email: str, password: str):
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO users (full_name, email, password_hash)
                VALUES (%s, %s, %s)
                RETURNING id, full_name, email, created_at;
                """,
                (full_name, email, hash_password(password))
            )

            user = cur.fetchone()

            return {
                "id": user[0],
                "full_name": user[1],
                "email": user[2],
                "created_at": user[3]
            }


def authenticate_user(email: str, password: str):
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, full_name, email, password_hash, created_at
                FROM users
                WHERE email = %s;
                """,
                (email,)
            )

            user = cur.fetchone()

    if user is None:
        return None

    if not verify_password(password, user[3]):
        return None

    return {
        "id": user[0],
        "full_name": user[1],
        "email": user[2],
        "created_at": user[4]
    }


def get_user_by_id(user_id: int):
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, full_name, email, created_at
                FROM users
                WHERE id = %s;
                """,
                (user_id,)
            )

            user = cur.fetchone()

    if user is None:
        return None

    return {
        "id": user[0],
        "full_name": user[1],
        "email": user[2],
        "created_at": user[3]
    }


def create_session(user_id: int, refresh_token_hash: str):
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO sessions (
                    user_id,
                    refresh_token_hash,
                    expires_at
                )
                VALUES (%s, %s, %s)
                RETURNING id;
                """,
                (user_id, refresh_token_hash, expires_at)
            )

            session = cur.fetchone()

            return session[0]


def get_active_session(refresh_token_hash: str):
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, user_id
                FROM sessions
                WHERE refresh_token_hash = %s
                  AND revoked_at IS NULL
                  AND expires_at > NOW();
                """,
                (refresh_token_hash,)
            )

            session = cur.fetchone()

    if session is None:
        return None

    return {
        "id": session[0],
        "user_id": session[1]
    }


def get_active_session_by_id(session_id: int):
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, user_id
                FROM sessions
                WHERE id = %s
                  AND revoked_at IS NULL
                  AND expires_at > NOW();
                """,
                (session_id,)
            )

            session = cur.fetchone()

    if session is None:
        return None

    return {
        "id": session[0],
        "user_id": session[1]
    }


def revoke_session(refresh_token_hash: str):
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE sessions
                SET revoked_at = NOW()
                WHERE refresh_token_hash = %s
                  AND revoked_at IS NULL;
                """,
                (refresh_token_hash,)
            )

            return cur.rowcount > 0

