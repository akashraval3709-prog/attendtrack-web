from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from pathlib import Path
import secrets
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import inspect, select, text
from sqlalchemy.orm import Session, selectinload

from .auth import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from .config import get_settings
from .database import Base, engine, get_db
from .models import DailyEntry, DailyLog, Trackable, User, utc_now
from .schemas import (
    AuthResponse,
    DailyEntryPayload,
    DailyLogResponse,
    DailyLogUpsertRequest,
    ForgotPasswordRequest,
    LoginRequest,
    ResetPasswordRequest,
    SignUpRequest,
    TrackableCreateRequest,
    TrackableResponse,
    TrackableUpdateRequest,
    UpdateProfileRequest,
    UserResponse,
)


def _ensure_trackable_time_columns() -> None:
    """Safely add start_time / end_time columns on existing databases (TiDB/MySQL/SQLite)."""
    inspector = inspect(engine)
    if not inspector.has_table("trackables"):
        return
    existing_cols = {col["name"] for col in inspector.get_columns("trackables")}
    with engine.begin() as conn:
        if "start_time" not in existing_cols:
            conn.execute(
                text("ALTER TABLE trackables ADD COLUMN start_time VARCHAR(5) NOT NULL DEFAULT ''")
            )
        if "end_time" not in existing_cols:
            conn.execute(
                text("ALTER TABLE trackables ADD COLUMN end_time VARCHAR(5) NOT NULL DEFAULT ''")
            )


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    _ensure_trackable_time_columns()
    yield


settings = get_settings()
app = FastAPI(title="AttendTrack API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=settings.cors_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _user_to_response(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        display_name=user.display_name,
        email=user.email,
        target_percent=user.target_percent,
        created_at=user.created_at,
    )


def _trackable_to_response(item: Trackable) -> TrackableResponse:
    return TrackableResponse(
        id=item.id,
        name=item.name,
        category=item.category,  # type: ignore[arg-type]
        code_or_tag=item.code_or_tag,
        start_time=item.start_time or "",
        end_time=item.end_time or "",
        is_active=item.is_active,
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


def _log_to_response(log: DailyLog) -> DailyLogResponse:
    entries_map = {
        entry.item_key: DailyEntryPayload(
            item_id=entry.item_key,
            item_name=entry.item_name,
            category=entry.category,  # type: ignore[arg-type]
            present_count=entry.present_count,
            absent_count=entry.absent_count,
            is_item_holiday=entry.is_item_holiday,
        )
        for entry in log.entries
    }
    return DailyLogResponse(
        date_key=log.date_key,
        day_of_week=log.day_of_week,
        is_holiday=log.is_holiday,
        holiday_reason=log.holiday_reason,
        entries=entries_map,
        updated_at=log.updated_at,
    )


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "attendtrack-api"}


@app.get("/api/app/version")
def get_app_version():
    current = get_settings()
    return {
        "latest_version_code": current.app_latest_version_code,
        "min_version_code": current.app_min_version_code,
        "latest_version_name": current.app_latest_version_name,
        "force_update": current.app_force_update,
        "apk_url": current.app_apk_url,
        "release_notes": current.app_release_notes,
    }


@app.post("/api/auth/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def signup(payload: SignUpRequest, db: Session = Depends(get_db)):
    normalized_email = payload.email.strip().lower()
    existing = db.scalar(select(User).where(User.email == normalized_email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        display_name=payload.display_name.strip(),
        email=normalized_email,
        password_hash=hash_password(payload.password),
        target_percent=75,
        created_at=utc_now(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    return AuthResponse(
        access_token=create_access_token(user.id),
        user=_user_to_response(user),
    )


@app.post("/api/auth/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    normalized_email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == normalized_email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    return AuthResponse(
        access_token=create_access_token(user.id),
        user=_user_to_response(user),
    )


@app.post("/api/auth/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    normalized_email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == normalized_email))
    if user is None:
        return {
            "message": "If an account exists for this email, a reset code has been generated."
        }

    code = f"{secrets.randbelow(900000) + 100000}"
    user.reset_code_hash = hash_password(code)
    user.reset_code_expires_at = utc_now() + timedelta(minutes=15)
    db.commit()

    response: dict[str, str] = {
        "message": "6-digit password reset code generated (valid for 15 minutes)."
    }
    if settings.allow_dev_reset_code:
        response["reset_code"] = code
    return response


@app.post("/api/auth/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    normalized_email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == normalized_email))
    if (
        user is None
        or not user.reset_code_hash
        or not user.reset_code_expires_at
        or user.reset_code_expires_at < utc_now()
        or not verify_password(payload.reset_code.strip(), user.reset_code_hash)
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset code.",
        )

    user.password_hash = hash_password(payload.new_password)
    user.reset_code_hash = None
    user.reset_code_expires_at = None
    db.commit()
    return {"message": "Password updated successfully. You can now log in."}


@app.get("/api/auth/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return _user_to_response(current_user)


@app.patch("/api/auth/me", response_model=UserResponse)
def update_me(
    payload: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.display_name is not None:
        cleaned = payload.display_name.strip()
        if not cleaned:
            raise HTTPException(status_code=400, detail="Display name cannot be empty.")
        current_user.display_name = cleaned
    if payload.target_percent is not None:
        current_user.target_percent = payload.target_percent
    db.commit()
    db.refresh(current_user)
    return _user_to_response(current_user)


@app.get("/api/trackables", response_model=list[TrackableResponse])
def list_trackables(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = db.scalars(
        select(Trackable)
        .where(Trackable.user_id == current_user.id)
        .order_by(Trackable.is_active.desc(), Trackable.created_at.asc(), Trackable.id.asc())
    ).all()
    return [_trackable_to_response(i) for i in items]


@app.post(
    "/api/trackables",
    response_model=TrackableResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_trackable(
    payload: TrackableCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = utc_now()
    item = Trackable(
        user_id=current_user.id,
        name=payload.name.strip(),
        category=payload.category,
        code_or_tag=payload.code_or_tag.strip(),
        start_time=payload.start_time,
        end_time=payload.end_time,
        is_active=True,
        created_at=now,
        updated_at=now,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return _trackable_to_response(item)


@app.patch("/api/trackables/{item_id}", response_model=TrackableResponse)
def update_trackable(
    item_id: int,
    payload: TrackableUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.scalar(
        select(Trackable).where(
            Trackable.id == item_id, Trackable.user_id == current_user.id
        )
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Item not found.")

    if payload.name is not None:
        cleaned = payload.name.strip()
        if not cleaned:
            raise HTTPException(status_code=400, detail="Name cannot be empty.")
        item.name = cleaned
    if payload.code_or_tag is not None:
        item.code_or_tag = payload.code_or_tag.strip()
    if payload.start_time is not None or payload.end_time is not None:
        if item.category != "FIXED_TASK":
            item.start_time = ""
            item.end_time = ""
        else:
            next_start = payload.start_time if payload.start_time is not None else item.start_time
            next_end = payload.end_time if payload.end_time is not None else item.end_time
            if bool(next_start) != bool(next_end):
                raise HTTPException(
                    status_code=400,
                    detail="Provide both start_time and end_time, or leave both empty.",
                )
            if next_start and next_end:
                sh, sm = (int(x) for x in next_start.split(":"))
                eh, em = (int(x) for x in next_end.split(":"))
                if (eh * 60 + em) == (sh * 60 + sm):
                    raise HTTPException(
                        status_code=400,
                        detail="Start time and end time cannot be the same.",
                    )
            item.start_time = next_start
            item.end_time = next_end
    if payload.is_active is not None:
        item.is_active = payload.is_active
    item.updated_at = utc_now()
    db.commit()
    db.refresh(item)
    return _trackable_to_response(item)


@app.delete("/api/trackables/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_trackable(
    item_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.scalar(
        select(Trackable).where(
            Trackable.id == item_id, Trackable.user_id == current_user.id
        )
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Item not found.")
    db.delete(item)
    db.commit()


@app.get("/api/daily-logs", response_model=list[DailyLogResponse])
def list_daily_logs(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    logs = db.scalars(
        select(DailyLog)
        .options(selectinload(DailyLog.entries))
        .where(DailyLog.user_id == current_user.id)
        .order_by(DailyLog.date_key.desc())
    ).all()
    return [_log_to_response(log) for log in logs]


@app.put("/api/daily-logs/{date_key}", response_model=DailyLogResponse)
def upsert_daily_log(
    date_key: str,
    payload: DailyLogUpsertRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        parsed_date = datetime.strptime(date_key, "%Y-%m-%d").date()
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail="Invalid date format. Expected YYYY-MM-DD.",
        )

    day_of_week = parsed_date.strftime("%A")
    now = utc_now()

    log = db.scalar(
        select(DailyLog)
        .options(selectinload(DailyLog.entries))
        .where(DailyLog.user_id == current_user.id, DailyLog.date_key == date_key)
    )
    if log is None:
        log = DailyLog(
            user_id=current_user.id,
            date_key=date_key,
            day_of_week=day_of_week,
            is_holiday=payload.is_holiday,
            holiday_reason=payload.holiday_reason.strip(),
            updated_at=now,
        )
        db.add(log)
        db.flush()
    else:
        log.day_of_week = day_of_week
        log.is_holiday = payload.is_holiday
        log.holiday_reason = payload.holiday_reason.strip()
        log.updated_at = now
        log.entries.clear()
        db.flush()

    owned_ids = set(
        db.scalars(select(Trackable.id).where(Trackable.user_id == current_user.id)).all()
    )

    for key, entry in payload.entries.items():
        has_activity = (
            entry.present_count > 0 or entry.absent_count > 0 or entry.is_item_holiday
        )
        if not has_activity:
            continue
        numeric_id = int(entry.item_id) if entry.item_id.isdigit() else None
        linked_id = numeric_id if numeric_id in owned_ids else None
        db.add(
            DailyEntry(
                daily_log_id=log.id,
                trackable_id=linked_id,
                item_key=key[:64],
                item_name=entry.item_name.strip()[:80],
                category=entry.category,
                present_count=entry.present_count,
                absent_count=entry.absent_count,
                is_item_holiday=entry.is_item_holiday,
            )
        )

    db.commit()
    db.refresh(log)
    log = db.scalar(
        select(DailyLog)
        .options(selectinload(DailyLog.entries))
        .where(DailyLog.id == log.id)
    )
    assert log is not None
    return _log_to_response(log)


FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if FRONTEND_DIST.is_dir():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found")
        target = (FRONTEND_DIST / full_path).resolve()
        if full_path and target.is_file() and str(target).startswith(str(FRONTEND_DIST.resolve())):
            return FileResponse(target)
        return FileResponse(FRONTEND_DIST / "index.html")
