import os
from functools import lru_cache
from urllib.parse import parse_qsl, quote_plus, urlencode, urlsplit, urlunsplit
from dotenv import load_dotenv

load_dotenv()


class Settings:
    def __init__(self) -> None:
        self.mysql_host: str = os.getenv("MYSQL_HOST", "127.0.0.1")
        self.mysql_port: int = int(os.getenv("MYSQL_PORT", "3306"))
        self.mysql_user: str = os.getenv("MYSQL_USER", "root")
        self.mysql_password: str = os.getenv("MYSQL_PASSWORD", "")
        self.mysql_database: str = os.getenv("MYSQL_DATABASE", "attendtrack")
        self.mysql_ssl_env: str = os.getenv("MYSQL_SSL", "").strip().lower()
        self.mysql_ssl_ca: str = os.getenv("MYSQL_SSL_CA", "").strip()
        self.database_url: str = os.getenv("DATABASE_URL", "").strip()
        self.jwt_secret: str = os.getenv(
            "JWT_SECRET", "attendtrack-dev-secret-change-for-prod-2026"
        )
        self.jwt_expire_minutes: int = int(os.getenv("JWT_EXPIRE_MINUTES", "43200"))
        raw_origins = os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,http://127.0.0.1:8000",
        )
        self.cors_origins: list[str] = [
            o.strip() for o in raw_origins.split(",") if o.strip()
        ]
        self.cors_origin_regex: str = os.getenv(
            "CORS_ORIGIN_REGEX",
            r"^https://([a-zA-Z0-9-]+\.)*(pages|workers)\.dev$|^https://appassets\.androidplatform\.net$|^https?://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$",
        )
        self.allow_dev_reset_code: bool = (
            os.getenv("ALLOW_DEV_RESET_CODE", "true").lower() == "true"
        )
        self.app_latest_version_code: int = int(os.getenv("APP_LATEST_VERSION_CODE", "3"))
        self.app_min_version_code: int = int(os.getenv("APP_MIN_VERSION_CODE", "3"))
        self.app_latest_version_name: str = os.getenv("APP_LATEST_VERSION_NAME", "1.0.2")
        self.app_force_update: bool = (
            os.getenv("APP_FORCE_UPDATE", "true").lower() == "true"
        )
        self.app_apk_url: str = os.getenv(
            "APP_APK_URL", "https://attendtrack-web.pages.dev/downloads/AttendTrack.apk"
        )
        self.app_release_notes: str = os.getenv(
            "APP_RELEASE_NOTES",
            "Added 4 new notification sounds (Twinkle, Splashes, Ingenious, Granules) — 8 sounds total!",
        )

    def should_use_ssl(self) -> bool:
        if self.mysql_ssl_env in {"true", "1", "yes", "required"}:
            return True
        if self.mysql_ssl_env in {"false", "0", "no", "disabled"}:
            return False
        target = f"{self.database_url} {self.mysql_host}".lower()
        return "tidbcloud.com" in target or self.mysql_port == 4000

    def get_sqlalchemy_url(self) -> str:
        if self.database_url:
            raw = self.database_url
            if raw.startswith("mysql://"):
                raw = "mysql+pymysql://" + raw.removeprefix("mysql://")
            if raw.startswith("mysql+pymysql://"):
                parts = urlsplit(raw)
                filtered_qs = [
                    (k, v)
                    for k, v in parse_qsl(parts.query, keep_blank_values=True)
                    if k.lower() not in {"ssl", "ssl_ca", "ssl_mode", "sslmode"}
                ]
                if not any(k.lower() == "charset" for k, _ in filtered_qs):
                    filtered_qs.append(("charset", "utf8mb4"))
                return urlunsplit(
                    (parts.scheme, parts.netloc, parts.path, urlencode(filtered_qs), parts.fragment)
                )
            return raw

        user_enc = quote_plus(self.mysql_user)
        pass_enc = quote_plus(self.mysql_password)
        auth = f"{user_enc}:{pass_enc}" if self.mysql_password else user_enc
        return (
            f"mysql+pymysql://{auth}@{self.mysql_host}:{self.mysql_port}"
            f"/{self.mysql_database}?charset=utf8mb4"
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
