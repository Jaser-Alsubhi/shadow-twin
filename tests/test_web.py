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
