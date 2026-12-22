
from datetime import date
from typing import Literal

from pydantic import BaseModel, Field


class ReportCreate(BaseModel):
    report_type: Literal["lost", "found"]

    title: str = Field(min_length=3, max_length=150)
    description: str = Field(min_length=10, max_length=3000)

    category: str = Field(min_length=2, max_length=80)
    color: str | None = Field(default=None, max_length=50)

    location: str = Field(min_length=2, max_length=255)
    report_date: date

    allow_email_contact: bool = False


class ReportUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=150)
    description: str | None = Field(default=None, min_length=10, max_length=3000)

    category: str | None = Field(default=None, min_length=2, max_length=80)
    color: str | None = Field(default=None, max_length=50)

    location: str | None = Field(default=None, min_length=2, max_length=255)
    report_date: date | None = None

    allow_email_contact: bool | None = None


class ReportStatusUpdate(BaseModel):
    status: Literal["returned", "closed"]
