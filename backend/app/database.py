from collections.abc import Generator
import certifi
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from .config import get_settings


class Base(DeclarativeBase):
    pass


def build_engine(url: str | None = None):
    settings = get_settings()
    target_url = url or settings.get_sqlalchemy_url()
    connect_args: dict = {}
    if target_url.startswith("sqlite"):
        connect_args["check_same_thread"] = False
    elif target_url.startswith("mysql+pymysql://") and settings.should_use_ssl():
        ca_path = settings.mysql_ssl_ca or certifi.where()
        connect_args["ssl_ca"] = ca_path
        connect_args["ssl_verify_cert"] = True
        connect_args["ssl_verify_identity"] = True

    return create_engine(
        target_url,
        pool_pre_ping=True,
        pool_recycle=300,
        connect_args=connect_args,
    )


engine = build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
