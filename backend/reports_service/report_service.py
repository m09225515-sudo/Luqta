
from database import get_connection


def create_report(user_id: int, report_data: dict):
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO reports (
                    user_id, report_type, title, description,
                    category, color, location, report_date,
                    allow_email_contact
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING id, user_id, report_type, title, description,
                          category, color, location, report_date,
                          status, created_at, allow_email_contact,
                          image_path;
                """,
                (
                    user_id,
                    report_data["report_type"],
                    report_data["title"],
                    report_data["description"],
                    report_data["category"],
                    report_data.get("color"),
                    report_data["location"],
                    report_data["report_date"],
                    report_data.get("allow_email_contact", False)
                )
            )
            return format_report(cur.fetchone())


def get_all_reports():
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, user_id, report_type, title, description,
                       category, color, location, report_date,
                       status, created_at, allow_email_contact,
                       image_path
                FROM reports
                ORDER BY created_at DESC;
                """
            )
            return [format_report(row) for row in cur.fetchall()]


def get_user_reports(user_id: int):
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, user_id, report_type, title, description,
                       category, color, location, report_date,
                       status, created_at, allow_email_contact,
                       image_path
                FROM reports
                WHERE user_id = %s
                ORDER BY created_at DESC;
                """,
                (user_id,)
            )
            return [format_report(row) for row in cur.fetchall()]


def get_report_by_id(report_id: int):
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, user_id, report_type, title, description,
                       category, color, location, report_date,
                       status, created_at, allow_email_contact,
                       image_path
                FROM reports
                WHERE id = %s;
                """,
                (report_id,)
            )
            row = cur.fetchone()

    return format_report(row) if row else None


def update_report(report_id: int, user_id: int, report_data: dict):
    allowed_fields = {
        "title", "description", "category",
        "color", "location", "report_date",
        "allow_email_contact"
    }

    updates = {
        key: value
        for key, value in report_data.items()
        if key in allowed_fields
    }

    if not updates:
        return None

    set_clause = ", ".join(f"{key} = %s" for key in updates)
    values = list(updates.values())

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"""
                UPDATE reports
                SET {set_clause}, updated_at = NOW()
                WHERE id = %s AND user_id = %s
                RETURNING id, user_id, report_type, title, description,
                          category, color, location, report_date,
                          status, created_at, allow_email_contact,
                          image_path;
                """,
                (*values, report_id, user_id)
            )
            row = cur.fetchone()

    return format_report(row) if row else None


def update_report_image_path(
    report_id: int,
    user_id: int,
    image_path: str
):
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE reports
                SET image_path = %s,
                    updated_at = NOW()
                WHERE id = %s AND user_id = %s
                RETURNING id, user_id, report_type, title, description,
                          category, color, location, report_date,
                          status, created_at, allow_email_contact,
                          image_path;
                """,
                (image_path, report_id, user_id)
            )
            row = cur.fetchone()

    return format_report(row) if row else None


def delete_report(report_id: int, user_id: int):
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                DELETE FROM reports
                WHERE id = %s AND user_id = %s
                RETURNING id;
                """,
                (report_id, user_id)
            )
            return cur.fetchone() is not None


def format_report(row):
    if row is None:
        return None

    return {
        "id": row[0],
        "user_id": row[1],
        "report_type": row[2],
        "title": row[3],
        "description": row[4],
        "category": row[5],
        "color": row[6],
        "location": row[7],
        "report_date": row[8],
        "status": row[9],
        "created_at": row[10],
        "allow_email_contact": row[11],
        "image_path": row[12]
    }


def update_report_status(report_id: int, user_id: int, new_status: str):
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                UPDATE reports
                SET status = %s,
                    updated_at = NOW()
                WHERE id = %s
                  AND user_id = %s
                  AND status = 'active'
                RETURNING id, user_id, report_type, title, description,
                          category, color, location, report_date,
                          status, created_at, allow_email_contact,
                          image_path;
                """,
                (new_status, report_id, user_id)
            )
            row = cur.fetchone()

    return format_report(row) if row else None
