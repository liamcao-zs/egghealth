def _payload(**overrides):
    body = {
        "name": "陈默",
        "relation": "SELF",
        "sex": "MALE",
        "birthYear": 1988,
        "heightCm": 175,
        "weightKg": 72,
    }
    body.update(overrides)
    return body


def test_create_and_get_member_computes_bmi(client, auth):
    created = client.post("/api/v1/members", json=_payload(), headers=auth)
    assert created.status_code == 201, created.text
    member = created.json()
    assert member["name"] == "陈默"
    assert member["bmi"] == 23.5

    fetched = client.get(f"/api/v1/members/{member['id']}", headers=auth)
    assert fetched.status_code == 200
    assert fetched.json()["id"] == member["id"]


def test_pregnancy_rejected_for_male(client, auth):
    response = client.post(
        "/api/v1/members", json=_payload(pregnancyStatus="PREGNANT"), headers=auth
    )
    assert response.status_code == 400
    assert response.json()["code"] == "VALIDATION_ERROR"


def test_member_list_paginates_twenty_members(client, auth):
    for index in range(20):
        response = client.post(
            "/api/v1/members", json=_payload(name=f"成员{index}"), headers=auth
        )
        assert response.status_code == 201
    page = client.get("/api/v1/members?page=0&size=10", headers=auth)
    assert page.status_code == 200
    body = page.json()
    assert body["total"] == 20
    assert body["totalPages"] == 2
    assert len(body["items"]) == 10


def test_member_isolation_between_users(client, auth, second_user_headers):
    created = client.post("/api/v1/members", json=_payload(), headers=auth).json()
    response = client.get(f"/api/v1/members/{created['id']}", headers=second_user_headers)
    assert response.status_code == 404
    assert response.json()["code"] == "MEMBER_NOT_FOUND"


def test_update_member(client, auth):
    created = client.post("/api/v1/members", json=_payload(), headers=auth).json()
    response = client.patch(
        f"/api/v1/members/{created['id']}",
        json={"weightKg": 75, "notes": "减重中"},
        headers=auth,
    )
    assert response.status_code == 200
    assert response.json()["weightKg"] == 75
    assert response.json()["notes"] == "减重中"


def test_delete_member_hides_it(client, auth):
    created = client.post("/api/v1/members", json=_payload(), headers=auth).json()
    assert client.delete(f"/api/v1/members/{created['id']}", headers=auth).status_code == 204
    assert client.get(f"/api/v1/members/{created['id']}", headers=auth).status_code == 404


def test_member_name_is_encrypted_at_rest(client, auth):
    created = client.post("/api/v1/members", json=_payload(), headers=auth).json()
    from sqlalchemy import text

    from app.core.db import engine

    with engine.connect() as conn:
        raw = conn.execute(
            text("SELECT name_enc FROM family_member WHERE id=:id"), {"id": created["id"]}
        ).scalar_one()
    assert raw.startswith("v1:")
    assert "陈默" not in raw


def test_future_birth_year_rejected(client, auth):
    response = client.post(
        "/api/v1/members", json=_payload(birthYear=2099), headers=auth
    )
    assert response.status_code == 400
    assert response.json()["code"] == "VALIDATION_ERROR"
