from uuid import uuid4

from tests.conftest import gerar_token_teste


def _headers(par_chaves_rsa, pastor_id, email, nome="Rev. Teste"):
    token = gerar_token_teste(par_chaves_rsa, pastor_id=pastor_id, email=email, nome=nome)
    return {"Authorization": f"Bearer {token}"}


def test_exportar_e_excluir_conta_com_isolamento(client, par_chaves_rsa):
    id_a = uuid4()
    id_b = uuid4()
    headers_a = _headers(par_chaves_rsa, id_a, "export.a@exemplo.org.br", "Rev. A")
    headers_b = _headers(par_chaves_rsa, id_b, "export.b@exemplo.org.br", "Rev. B")

    # Popula dados para Pastor A e Pastor B
    client.patch("/api/v1/relatorios/2026", headers=headers_a, json={"local": "Recife - PE"})
    client.put(
        "/api/v1/relatorios/2026/avaliacoes/A",
        headers=headers_a,
        json={"p1": "Desafio A", "p3_resultado": "muito_bons"},
    )
    client.put(
        f"/api/v1/lancamentos/{uuid4()}",
        headers=headers_a,
        json={"categoria_codigo": "santa_ceia", "data": "2026-04-05", "quantidade": 2},
    )
    client.post(
        "/api/v1/anotacoes",
        headers=headers_a,
        json={"ano": 2026, "secao": "A", "texto": "Nota privada A"},
    )

    client.patch("/api/v1/relatorios/2026", headers=headers_b, json={"local": "Patos - PB"})
    client.put(
        f"/api/v1/lancamentos/{uuid4()}",
        headers=headers_b,
        json={"categoria_codigo": "pregacao", "data": "2026-04-06", "quantidade": 7},
    )

    # Exportação do Pastor A contém apenas os dados de A
    resp_exp = client.get("/api/v1/me/exportar", headers=headers_a)
    assert resp_exp.status_code == 200
    assert "application/json" in resp_exp.headers["content-type"]
    dados = resp_exp.json()
    assert dados["sistema"] == "SIMPresb"
    assert dados["pastor"]["id"] == str(id_a)
    assert len(dados["relatorios"]) == 1
    assert dados["relatorios"][0]["local"] == "Recife - PE"
    assert len(dados["avaliacoes"]) == 1
    assert len(dados["lancamentos"]) == 1
    assert len(dados["anotacoes"]) == 1
    assert "Patos - PB" not in resp_exp.text

    # Exclusão da conta do Pastor A remove todos os dados de A
    resp_del = client.delete("/api/v1/me", headers=headers_a)
    assert resp_del.status_code == 200
    assert resp_del.json()["excluido"] is True

    # Dados do Pastor B permanecem intactos
    resp_exp_b = client.get("/api/v1/me/exportar", headers=headers_b)
    assert resp_exp_b.status_code == 200
    dados_b = resp_exp_b.json()
    assert dados_b["relatorios"][0]["local"] == "Patos - PB"
    assert len(dados_b["lancamentos"]) == 1
    assert dados_b["lancamentos"][0]["quantidade"] == 7
