def test_login_returns_token_when_credentials_correct(client):
    response = client.post(
        "/api/v1/auth/login", json={"username": "demo", "password": "Demo@2026"}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["tokenType"] == "Bearer"
    assert body["user"]["username"] == "demo"
    assert body["user"]["role"] == "USER"


def test_login_is_generic_when_password_wrong(client):
    response = client.post(
        "/api/v1/auth/login", json={"username": "demo", "password": "wrong"}
    )
    assert response.status_code == 401
    assert response.json()["code"] == "AUTH_INVALID"
    assert response.json()["detail"] == "用户名或密码不正确。"


def test_login_locks_after_five_failures(client):
    for index in range(5):
        response = client.post(
            "/api/v1/auth/login", json={"username": "demo", "password": "wrong"}
        )
        assert response.status_code == (423 if index == 4 else 401)
    locked = client.post(
        "/api/v1/auth/login", json={"username": "demo", "password": "Demo@2026"}
    )
    assert locked.status_code == 423
    assert locked.json()["code"] == "AUTH_LOCKED"


def test_me_requires_token(client):
    assert client.get("/api/v1/auth/me").status_code == 401


def test_me_returns_current_user(client, auth):
    response = client.get("/api/v1/auth/me", headers=auth)
    assert response.status_code == 200
    assert response.json()["username"] == "demo"


def test_logout_succeeds(client, auth):
    assert client.post("/api/v1/auth/logout", headers=auth).status_code == 204


def test_admin_cannot_read_member_health_data(client, admin_headers):
    response = client.get("/api/v1/members", headers=admin_headers)
    assert response.status_code == 403
    assert response.json()["code"] == "FORBIDDEN"
