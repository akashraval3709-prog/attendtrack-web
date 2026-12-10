import os
import tempfile
from fastapi.testclient import TestClient

_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"

from app.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


def setup_module():
    Base.metadata.create_all(bind=engine)


def teardown_module():
    engine.dispose()
    if os.path.exists(_tmp_db.name):
        os.remove(_tmp_db.name)


def test_multi_user_isolation_and_crud():
    with TestClient(app) as client:
        r1 = client.post(
            "/api/auth/signup",
            json={
                "display_name": "Akash",
                "email": "akash@example.com",
                "password": "password123",
            },
        )
        assert r1.status_code == 201
        token1 = r1.json()["access_token"]
        h1 = {"Authorization": f"Bearer {token1}"}

        assert client.get("/api/trackables", headers=h1).json() == []
        assert client.get("/api/daily-logs", headers=h1).json() == []

        lec = client.post(
            "/api/trackables",
            headers=h1,
            json={"name": "DBMS", "category": "LECTURE", "code_or_tag": "CS301"},
        )
        assert lec.status_code == 201
        lec_id = lec.json()["id"]

        task = client.post(
            "/api/trackables",
            headers=h1,
            json={
                "name": "CMAT Quant",
                "category": "FIXED_TASK",
                "code_or_tag": "CMAT",
                "start_time": "19:00",
                "end_time": "20:30",
            },
        )
        assert task.status_code == 201
        assert task.json()["start_time"] == "19:00"
        assert task.json()["end_time"] == "20:30"
        task_id = task.json()["id"]

        bad_task = client.post(
            "/api/trackables",
            headers=h1,
            json={
                "name": "Bad Time",
                "category": "FIXED_TASK",
                "code_or_tag": "",
                "start_time": "20:00",
                "end_time": "20:00",
            },
        )
        assert bad_task.status_code == 422

        midnight_task = client.post(
            "/api/trackables",
            headers=h1,
            json={
                "name": "Midnight Reasoning",
                "category": "FIXED_TASK",
                "code_or_tag": "",
                "start_time": "23:00",
                "end_time": "00:00",
            },
        )
        assert midnight_task.status_code == 201
        assert midnight_task.json()["start_time"] == "23:00"
        assert midnight_task.json()["end_time"] == "00:00"

        upd_task = client.patch(
            f"/api/trackables/{task_id}",
            headers=h1,
            json={"start_time": "18:00", "end_time": "20:00"},
        )
        assert upd_task.status_code == 200
        assert upd_task.json()["start_time"] == "18:00"
        assert upd_task.json()["end_time"] == "20:00"

        put_res = client.put(
            "/api/daily-logs/2026-12-08",
            headers=h1,
            json={
                "is_holiday": False,
                "holiday_reason": "",
                "entries": {
                    str(lec_id): {
                        "item_id": str(lec_id),
                        "item_name": "DBMS",
                        "category": "LECTURE",
                        "present_count": 2,
                        "absent_count": 1,
                        "is_item_holiday": False,
                    },
                    str(task_id): {
                        "item_id": str(task_id),
                        "item_name": "CMAT Quant",
                        "category": "FIXED_TASK",
                        "present_count": 1,
                        "absent_count": 0,
                        "is_item_holiday": False,
                    },
                },
            },
        )
        assert put_res.status_code == 200
        assert put_res.json()["day_of_week"] == "Tuesday"

        r2 = client.post(
            "/api/auth/signup",
            json={
                "display_name": "Devid",
                "email": "devid@example.com",
                "password": "password456",
            },
        )
        assert r2.status_code == 201
        h2 = {"Authorization": f"Bearer {r2.json()['access_token']}"}
        assert client.get("/api/trackables", headers=h2).json() == []
        assert client.get("/api/daily-logs", headers=h2).json() == []
        assert (
            client.patch(
                f"/api/trackables/{lec_id}",
                headers=h2,
                json={"name": "Hacked"},
            ).status_code
            == 404
        )
        assert client.delete(f"/api/trackables/{lec_id}", headers=h2).status_code == 404

        fp = client.post("/api/auth/forgot-password", json={"email": "devid@example.com"})
        assert fp.status_code == 200
        code = fp.json()["reset_code"]
        rp = client.post(
            "/api/auth/reset-password",
            json={
                "email": "devid@example.com",
                "reset_code": code,
                "new_password": "newpassword789",
            },
        )
        assert rp.status_code == 200
        login_new = client.post(
            "/api/auth/login",
            json={"email": "devid@example.com", "password": "newpassword789"},
        )
        assert login_new.status_code == 200

        ver = client.get("/api/app/version")
        assert ver.status_code == 200
        assert ver.json()["latest_version_code"] >= 1
        assert "apk_url" in ver.json()


def test_tidb_url_normalization_and_ssl(monkeypatch):
    from app.config import Settings

    monkeypatch.setenv(
        "DATABASE_URL",
        "mysql://user1:pass1@gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000/attendtrack?ssl_mode=VERIFY_IDENTITY",
    )
    monkeypatch.delenv("MYSQL_SSL", raising=False)
    s = Settings()
    assert s.should_use_ssl() is True
    url = s.get_sqlalchemy_url()
    assert url.startswith("mysql+pymysql://user1:pass1@gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000/attendtrack")
    assert "ssl_mode" not in url
    assert "charset=utf8mb4" in url
