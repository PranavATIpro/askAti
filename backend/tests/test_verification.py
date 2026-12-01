from app.config import settings

KEY = {"X-Admin-Key": settings.ADMIN_API_KEY}


def _make(client, title="Verification Test"):
    res = client.post("/api/runbooks", json={
        "title": title,
        "objective": "Check the status flow",
        "steps": [{"step_number": 1, "step_title": "One", "command": "ls", "expected_output": "a listing", "if_unexpected": "check the path"}],
    })
    assert res.status_code == 200
    return res.json()


def test_new_runbook_is_not_verified_and_keeps_new_fields(client):
    rb = _make(client)
    assert rb["is_verified"] is False
    assert rb["verified_by"] is None and rb["verified_at"] is None
    assert rb["objective"] == "Check the status flow"
    assert rb["steps"][0]["expected_output"] == "a listing"
    assert rb["steps"][0]["if_unexpected"] == "check the path"


def test_verification_needs_the_reviewer_key(client):
    rb = _make(client)
    url = f"/api/runbooks/{rb['id']}/verification"
    body = {"verified": True, "reviewer": "A. Reviewer"}
    assert client.patch(url, json=body).status_code == 403                                   # no key
    assert client.patch(url, json=body, headers={"X-Admin-Key": "wrong"}).status_code == 403  # wrong key
    assert client.get(f"/api/runbooks/{rb['id']}").json()["is_verified"] is False


def test_verify_unverify_records_reviewer_and_is_independent_per_runbook(client):
    a, b = _make(client, "A"), _make(client, "B")
    res = client.patch(f"/api/runbooks/{a['id']}/verification", json={"verified": True, "reviewer": "A. Reviewer"}, headers=KEY)
    assert res.status_code == 200
    data = res.json()
    assert data["is_verified"] and data["verified_by"] == "A. Reviewer" and data["verified_at"] and data["last_updated_by"] == "A. Reviewer"

    # persisted, visible on the list, and the other runbook is unaffected
    items = {i["title"]: i for i in client.get("/api/runbooks").json()["items"]}
    assert items["A"]["is_verified"] is True and items["B"]["is_verified"] is False

    res = client.patch(f"/api/runbooks/{a['id']}/verification", json={"verified": False, "reviewer": "A. Reviewer"}, headers=KEY)
    assert res.json()["is_verified"] is False and res.json()["verified_by"] is None


def test_reviewer_name_is_required(client):
    rb = _make(client)
    res = client.patch(f"/api/runbooks/{rb['id']}/verification", json={"verified": True, "reviewer": "  "}, headers=KEY)
    assert res.status_code == 400


def test_editing_a_verified_runbook_withdraws_the_approval(client):
    rb = _make(client)
    client.patch(f"/api/runbooks/{rb['id']}/verification", json={"verified": True, "reviewer": "R"}, headers=KEY)
    res = client.put(f"/api/runbooks/{rb['id']}", json={"description": "changed"})
    assert res.json()["is_verified"] is False and res.json()["verified_by"] is None


def test_reviewer_check_endpoint(client):
    assert client.get("/api/reviewer/check").status_code == 403
    assert client.get("/api/reviewer/check", headers={"X-Admin-Key": "nope"}).status_code == 403
    assert client.get("/api/reviewer/check", headers=KEY).json() == {"ok": True}
