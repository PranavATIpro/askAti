def _make(client, title="Verification Test"):
    res = client.post("/api/runbooks", json={
        "title": title,
        "steps": [{"step_number": 1, "step_title": "One", "command": "ls", "expected_output": "a listing"}],
    })
    assert res.status_code == 200
    return res.json()


def test_new_runbook_is_not_verified_and_keeps_step_fields(client):
    rb = _make(client)
    assert rb["is_verified"] is False
    assert rb["steps"][0]["expected_output"] == "a listing"


def test_tick_and_untick_needs_no_key_or_body_beyond_the_flag(client):
    rb = _make(client)
    url = f"/api/runbooks/{rb['id']}/verification"
    res = client.patch(url, json={"verified": True})          # no header, no reviewer name
    assert res.status_code == 200 and res.json()["is_verified"] is True
    assert client.get(f"/api/runbooks/{rb['id']}").json()["is_verified"] is True   # persisted
    res = client.patch(url, json={"verified": False})
    assert res.json()["is_verified"] is False and res.json()["verified_by"] is None


def test_each_runbook_has_its_own_status(client):
    a, b = _make(client, "A"), _make(client, "B")
    client.patch(f"/api/runbooks/{a['id']}/verification", json={"verified": True})
    items = {i["title"]: i for i in client.get("/api/runbooks").json()["items"]}
    assert items["A"]["is_verified"] is True and items["B"]["is_verified"] is False


def test_unknown_runbook_is_404(client):
    assert client.patch("/api/runbooks/nope/verification", json={"verified": True}).status_code == 404


def test_editing_a_verified_runbook_clears_the_tick(client):
    rb = _make(client)
    client.patch(f"/api/runbooks/{rb['id']}/verification", json={"verified": True})
    res = client.put(f"/api/runbooks/{rb['id']}", json={"description": "changed"})
    assert res.json()["is_verified"] is False
