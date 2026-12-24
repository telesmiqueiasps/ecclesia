def test_health_raiz_e_v1(client):
    resp_raiz = client.get("/health")
    assert resp_raiz.status_code == 200
    assert resp_raiz.json() == {"status": "ok", "servico": "relatorio-pastoral-api"}

    resp_v1 = client.get("/api/v1/health")
    assert resp_v1.status_code == 200
    assert resp_v1.json() == {"status": "ok", "servico": "relatorio-pastoral-api"}


def test_health_db(client):
    resp = client.get("/api/v1/health/db")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok", "banco": "ok"}
