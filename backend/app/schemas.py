from datetime import datetime
import re
from typing import Literal
from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator


CategoryLiteral = Literal["LECTURE", "FIXED_TASK"]
_HHMM_RE = re.compile(r"^(?:[01]\d|2[0-3]):[0-5]\d$")


def _normalize_time_str(value: str | None) -> str:
    if value is None:
        return ""
    cleaned = value.strip()
    if not cleaned:
        return ""
    if not _HHMM_RE.match(cleaned):
        raise ValueError("Time must be in HH:MM 24-hour format.")
    return cleaned


def _to_minutes(hhmm: str) -> int:
    hh, mm = hhmm.split(":")
    return int(hh) * 60 + int(mm)


class SignUpRequest(BaseModel):
    display_name: str = Field(..., min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)

    @field_validator("display_name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Display name cannot be empty")
        return cleaned


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    reset_code: str = Field(..., min_length=6, max_length=12)
    new_password: str = Field(..., min_length=6, max_length=128)


class UserResponse(BaseModel):
    id: int
    display_name: str
    email: str
    target_percent: int
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class UpdateProfileRequest(BaseModel):
    display_name: str | None = Field(default=None, min_length=1, max_length=100)
    target_percent: int | None = Field(default=None, ge=1, le=100)


class TrackableCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    category: CategoryLiteral
    code_or_tag: str = Field(default="", max_length=30)
    start_time: str = Field(default="", max_length=5)
    end_time: str = Field(default="", max_length=5)

    @field_validator("name")
    @classmethod
    def strip_item_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Name cannot be empty")
        return cleaned

    @field_validator("start_time", "end_time")
    @classmethod
    def validate_hhmm(cls, v: str) -> str:
        return _normalize_time_str(v)

    @model_validator(mode="after")
    def validate_time_window(self) -> "TrackableCreateRequest":
        if self.category != "FIXED_TASK":
            self.start_time = ""
            self.end_time = ""
            return self
        if bool(self.start_time) != bool(self.end_time):
            raise ValueError("Provide both start_time and end_time, or leave both empty.")
        if self.start_time and self.end_time:
            if _to_minutes(self.end_time) == _to_minutes(self.start_time):
                raise ValueError("Start time and end time cannot be the same.")
        return self


class TrackableUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    code_or_tag: str | None = Field(default=None, max_length=30)
    start_time: str | None = Field(default=None, max_length=5)
    end_time: str | None = Field(default=None, max_length=5)
    is_active: bool | None = None

    @field_validator("start_time", "end_time")
    @classmethod
    def validate_optional_hhmm(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return _normalize_time_str(v)


class TrackableResponse(BaseModel):
    id: int
    name: str
    category: CategoryLiteral
    code_or_tag: str
    start_time: str
    end_time: str
    is_active: bool
    created_at: datetime
    updated_at: datetime


class DailyEntryPayload(BaseModel):
    item_id: str = Field(..., min_length=1, max_length=64)
    item_name: str = Field(..., min_length=1, max_length=80)
    category: CategoryLiteral
    present_count: int = Field(default=0, ge=0, le=20)
    absent_count: int = Field(default=0, ge=0, le=20)
    is_item_holiday: bool = False


class DailyLogUpsertRequest(BaseModel):
    is_holiday: bool = False
    holiday_reason: str = Field(default="", max_length=100)
    entries: dict[str, DailyEntryPayload] = Field(default_factory=dict)


class DailyLogResponse(BaseModel):
    date_key: str
    day_of_week: str
    is_holiday: bool
    holiday_reason: str
    entries: dict[str, DailyEntryPayload]
    updated_at: datetime
