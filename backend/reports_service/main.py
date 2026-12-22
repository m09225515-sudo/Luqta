import os
import uuid
from pathlib import Path
from io import BytesIO

from fastapi import (
    FastAPI, Cookie, HTTPException,
    UploadFile, File
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from PIL import Image, UnidentifiedImageError

from database import get_connection
from schemas import ReportCreate, ReportUpdate, ReportStatusUpdate
from auth_client import verify_user

from report_service import (
    create_report,
    get_all_reports,
    get_user_reports,
    get_report_by_id,
    update_report,
    delete_report,
    update_report_status,
    update_report_image_path
)


app = FastAPI(
    title="Luqta Reports Service",
    description="Reports management service for Luqta",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5500"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

UPLOAD_DIR = Path("/app/uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

MAX_IMAGE_SIZE = 5 * 1024 * 1024

ALLOWED_FORMATS = {
    "JPEG": ".jpg",
    "PNG": ".png",
    "WEBP": ".webp"
}

app.mount(
    "/uploads",
    StaticFiles(directory=str(UPLOAD_DIR)),
    name="uploads"
)


def get_authenticated_user(access_token: str | None):
    if not access_token:
        raise HTTPException(
            status_code=401,
            detail="Not authenticated"
        )

    try:
        user_id = verify_user(access_token)
        return user_id

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Users service unavailable"
        )


def delete_report_image(image_path: str | None):
    """
    Delete the image belonging to a report.
    Only files inside UPLOAD_DIR are allowed to be deleted.
    """

    if not image_path:
        return

    filename = Path(image_path).name

    if not filename:
        return

    image_file = (UPLOAD_DIR / filename).resolve()

    if image_file.parent != UPLOAD_DIR.resolve():
        return

    try:
        image_file.unlink(missing_ok=True)

    except OSError as error:
        print(f"Could not delete report image: {error}")


@app.get("/")
def home():
    return {
        "message": "Luqta Reports Service is running!",
        "service": "reports"
    }


@app.get("/health")
def health():
    try:
        conn = get_connection()
        conn.close()

        return {
            "status": "healthy",
            "service": "reports",
            "database": "connected"
        }

    except Exception:
        return {
            "status": "unhealthy",
            "service": "reports",
            "database": "disconnected"
        }


@app.post("/reports")
def create_new_report(
    report: ReportCreate,
    luqta_access: str | None = Cookie(default=None)
):
    user_id = get_authenticated_user(luqta_access)
    return create_report(user_id, report.model_dump())


@app.post("/reports/{report_id}/image")
async def upload_report_image(
    report_id: int,
    image: UploadFile = File(...),
    luqta_access: str | None = Cookie(default=None)
):
    user_id = get_authenticated_user(luqta_access)

    report = get_report_by_id(report_id)

    if not report:
        raise HTTPException(
            status_code=404,
            detail="Report not found"
        )

    if report["user_id"] != user_id:
        raise HTTPException(
            status_code=403,
            detail="You do not own this report"
        )

    # Keep the old image path until the new image is saved successfully.
    old_image_path = report.get("image_path")

    content = await image.read(MAX_IMAGE_SIZE + 1)

    if not content:
        raise HTTPException(
            status_code=400,
            detail="Image file is empty"
        )

    if len(content) > MAX_IMAGE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Image size must not exceed 5MB"
        )

    try:
        with Image.open(BytesIO(content)) as img:
            img.verify()
            image_format = img.format

    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(
            status_code=400,
            detail="Invalid image file"
        )

    if image_format not in ALLOWED_FORMATS:
        raise HTTPException(
            status_code=400,
            detail="Only JPEG, PNG and WebP images are allowed"
        )

    filename = f"{uuid.uuid4().hex}{ALLOWED_FORMATS[image_format]}"
    destination = UPLOAD_DIR / filename

    try:
        destination.write_bytes(content)

        updated_report = update_report_image_path(
            report_id,
            user_id,
            f"/uploads/{filename}"
        )

        if not updated_report:
            destination.unlink(missing_ok=True)
            raise HTTPException(
                status_code=404,
                detail="Report not found or not owned by user"
            )

        # Delete the old image only after the database update succeeds.
        if old_image_path and old_image_path != updated_report["image_path"]:
            delete_report_image(old_image_path)

        return {
            "message": "Image uploaded successfully",
            "image_url": updated_report["image_path"]
        }

    except HTTPException:
        raise

    except Exception:
        destination.unlink(missing_ok=True)
        raise HTTPException(
            status_code=500,
            detail="Could not save image"
        )


@app.get("/reports")
def list_reports():
    reports = get_all_reports()

    return {
        "total": len(reports),
        "reports": reports
    }


@app.get("/reports/my")
def list_my_reports(
    luqta_access: str | None = Cookie(default=None)
):
    user_id = get_authenticated_user(luqta_access)
    reports = get_user_reports(user_id)

    return {
        "total": len(reports),
        "reports": reports
    }


@app.get("/reports/{report_id}/contact")
def get_report_contact(
    report_id: int,
    luqta_access: str | None = Cookie(default=None)
):
    user_id = get_authenticated_user(luqta_access)

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT users.email, reports.user_id,
                       reports.allow_email_contact
                FROM reports
                JOIN users ON users.id = reports.user_id
                WHERE reports.id = %s;
                """,
                (report_id,)
            )
            row = cur.fetchone()

    if not row:
        raise HTTPException(
            status_code=404,
            detail="Report not found"
        )

    owner_email, owner_id, allow_email_contact = row

    if not allow_email_contact:
        return {
            "allowed": False,
            "message": "صاحب البلاغ لا يسمح بالتواصل عبر البريد الإلكتروني."
        }

    if owner_id == user_id:
        raise HTTPException(
            status_code=403,
            detail="You cannot request contact details for your own report"
        )

    return {
        "allowed": True,
        "email": owner_email
    }


@app.get("/reports/{report_id}")
def get_report(report_id: int):
    report = get_report_by_id(report_id)

    if not report:
        raise HTTPException(
            status_code=404,
            detail="Report not found"
        )

    return report


@app.patch("/reports/{report_id}")
def edit_report(
    report_id: int,
    report: ReportUpdate,
    luqta_access: str | None = Cookie(default=None)
):
    user_id = get_authenticated_user(luqta_access)

    updated_report = update_report(
        report_id,
        user_id,
        report.model_dump(exclude_unset=True)
    )

    if not updated_report:
        raise HTTPException(
            status_code=404,
            detail="Report not found or not owned by user"
        )

    return updated_report


@app.delete("/reports/{report_id}")
def remove_report(
    report_id: int,
    luqta_access: str | None = Cookie(default=None)
):
    user_id = get_authenticated_user(luqta_access)

    report = get_report_by_id(report_id)

    if not report:
        raise HTTPException(
            status_code=404,
            detail="Report not found or not owned by user"
        )

    if report["user_id"] != user_id:
        raise HTTPException(
            status_code=404,
            detail="Report not found or not owned by user"
        )

    image_path = report.get("image_path")

    deleted = delete_report(report_id, user_id)

    if not deleted:
        raise HTTPException(
            status_code=404,
            detail="Report not found or not owned by user"
        )

    delete_report_image(image_path)

    return {
        "message": "Report deleted successfully"
    }


@app.patch("/reports/{report_id}/status")
def change_report_status(
    report_id: int,
    status_data: ReportStatusUpdate,
    luqta_access: str | None = Cookie(default=None)
):
    user_id = get_authenticated_user(luqta_access)

    updated_report = update_report_status(
        report_id,
        user_id,
        status_data.status
    )

    if not updated_report:
        raise HTTPException(
            status_code=404,
            detail="Report not found, not owned by user, or not active"
        )

    return updated_report