from datetime import datetime
from typing import Literal
from pydantic import BaseModel, EmailStr, Field, field_validator


CategoryLiteral = Literal["LECTURE", "FIXED_TASK"]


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

    @field_validator("name")
    @classmethod
    def strip_item_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Name cannot be empty")
        return cleaned


class TrackableUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    code_or_tag: str | None = Field(default=None, max_length=30)
    is_active: bool | None = None


class TrackableResponse(BaseModel):
    id: int
    name: str
    category: CategoryLiteral
    code_or_tag: str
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
