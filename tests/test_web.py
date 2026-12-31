from fastapi.testclient import TestClient


def test_website():
    from web.app import app
    client = TestClient(app)
    body = {"weight_g": 2500, "zone": 2, "value": 30000, "day": 1}
    reply = client.post("/api/price", json=body)
    assert reply.status_code == 200 and "match" in reply.json()
    assert client.post("/api/price", json={**body, "zone": 99}).status_code == 422
    assert client.post("/api/rollout").json()["outcome"] in ("switched_over", "rolled_back")
    assert client.get("/").status_code == 200
    assert len(client.get("/api/status").json()["benchmarks"]["baseline"]) == 5


def test_evidence_pages():
    from web.app import app
    client = TestClient(app)
    assert client.get("/case").status_code == 200
    assert client.get("/static/evidence.js").status_code == 200
    assert "verdict" in client.get("/api/assessment").json()
    assert client.get("/regression.csv").text.startswith("weight_g")
    body = {"weight_g": 100, "zone": 2, "value": 50001, "day": 1}
    reply = client.post("/api/price", json=body).json()
    assert reply["unsure"] and 6 in reply["rules"]
