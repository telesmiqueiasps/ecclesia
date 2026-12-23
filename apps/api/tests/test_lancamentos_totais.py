from uuid import uuid4

from sqlalchemy import update

from app.models import Relatorio
from tests.conftest import gerar_token_teste


def _headers(par_chaves_rsa, pastor_id, email, nome="Rev. Teste"):
    token = gerar_token_teste(par_chaves_rsa, pastor_id=pastor_id, email=email, nome=nome)
    return {"Authorization": f"Bearer {token}"}


def test_listar_18_categorias(client, par_chaves_rsa):
    headers = _headers(par_chaves_rsa, uuid4(), "cat@exemplo.org.br")
    resp = client.get("/api/v1/categorias", headers=headers)
    assert resp.status_code == 200
    categorias = resp.json()
    assert len(categorias) == 18
    assert [c["grupo"] for c in categorias[:6]] == ["atos"] * 6
    assert [c["grupo"] for c in categorias[6:12]] == ["doutrinacao"] * 6
    assert [c["grupo"] for c in categorias[12:]] == ["visitas"] * 6


def test_put_idempotente_totais_filtros_e_exclusao_logica(client, par_chaves_rsa):
    pastor_id = uuid4()
    headers = _headers(par_chaves_rsa, pastor_id, "pastor.totais@exemplo.org.br")

    id_1 = uuid4()
    id_2 = uuid4()
    id_3 = uuid4()

    # Cria 3 lançamentos em meses diferentes
    r1 = client.put(
        f"/api/v1/lancamentos/{id_1}",
        headers=headers,
        json={"categoria_codigo": "santa_ceia", "data": "2026-01-12", "quantidade": 2, "observacao": "saldo inicial"},
    )
    assert r1.status_code == 200
    assert r1.json()["ano"] == 2026

    # Reenvio idempotente no mesmo UUID atualiza sem duplicar
    r1_upd = client.put(
        f"/api/v1/lancamentos/{id_1}",
        headers=headers,
        json={"categoria_codigo": "santa_ceia", "data": "2026-01-12", "quantidade": 3, "observacao": "saldo inicial"},
    )
    assert r1_upd.status_code == 200
    assert r1_upd.json()["quantidade"] == 3

    r2 = client.put(
        f"/api/v1/lancamentos/{id_2}",
        headers=headers,
        json={"categoria_codigo": "profissao_fe_batismo", "data": "2026-02-20", "quantidade": 1},
    )
    assert r2.status_code == 200

    r3 = client.put(
        f"/api/v1/lancamentos/{id_3}",
        headers=headers,
        json={"categoria_codigo": "lares", "data": "2026-02-25", "quantidade": 4},
    )
    assert r3.status_code == 200

    # Confere totais
    totais = client.get("/api/v1/relatorios/2026/totais", headers=headers).json()
    assert totais["total_geral"] == 8
    assert totais["totais_por_grupo"] == {"atos": 4, "doutrinacao": 0, "visitas": 4}
    por_codigo = {c["codigo"]: c["total"] for c in totais["categorias"]}
    assert por_codigo["santa_ceia"] == 3
    assert por_codigo["profissao_fe_batismo"] == 1
    assert por_codigo["profissao_fe"] == 0  # profissao_fe_batismo é independente
    assert por_codigo["batismo_infantil"] == 0
    assert por_codigo["lares"] == 4

    # Filtros por grupo e mês
    lista_fev = client.get("/api/v1/lancamentos?ano=2026&mes=2", headers=headers).json()
    assert len(lista_fev) == 2

    lista_atos = client.get("/api/v1/lancamentos?ano=2026&grupo=atos", headers=headers).json()
    assert len(lista_atos) == 2

    # Exclusão lógica remove dos totais e da listagem
    del_resp = client.delete(f"/api/v1/lancamentos/{id_3}", headers=headers)
    assert del_resp.status_code == 204

    totais_apos = client.get("/api/v1/relatorios/2026/totais", headers=headers).json()
    assert totais_apos["total_geral"] == 4
    assert totais_apos["totais_por_grupo"]["visitas"] == 0

    lista_visitas = client.get("/api/v1/lancamentos?ano=2026&grupo=visitas", headers=headers).json()
    assert lista_visitas == []


def test_isolamento_entre_pastores_em_lancamentos_e_totais(client, par_chaves_rsa):
    headers_a = _headers(par_chaves_rsa, uuid4(), "pa@exemplo.org.br", "Rev. A")
    headers_b = _headers(par_chaves_rsa, uuid4(), "pb@exemplo.org.br", "Rev. B")

    lanc_id = uuid4()
    resp_a = client.put(
        f"/api/v1/lancamentos/{lanc_id}",
        headers=headers_a,
        json={"categoria_codigo": "pregacao", "data": "2026-03-10", "quantidade": 5},
    )
    assert resp_a.status_code == 200

    # Pastor B não vê lançamentos nem totais do Pastor A
    assert client.get("/api/v1/lancamentos?ano=2026", headers=headers_b).json() == []
    assert client.get("/api/v1/relatorios/2026/totais", headers=headers_b).json()["total_geral"] == 0

    # Pastor B não consegue sobrescrever (PUT) nem excluir (DELETE) lançamento do Pastor A
    resp_put_b = client.put(
        f"/api/v1/lancamentos/{lanc_id}",
        headers=headers_b,
        json={"categoria_codigo": "pregacao", "data": "2026-03-10", "quantidade": 99},
    )
    assert resp_put_b.status_code == 403

    resp_del_b = client.delete(f"/api/v1/lancamentos/{lanc_id}", headers=headers_b)
    assert resp_del_b.status_code == 404

    # Dados do Pastor A permanecem intactos
    assert client.get("/api/v1/relatorios/2026/totais", headers=headers_a).json()["total_geral"] == 5


def test_bloqueia_alteracao_em_relatorio_finalizado(client, db_session, par_chaves_rsa):
    pastor_id = uuid4()
    headers = _headers(par_chaves_rsa, pastor_id, "finalizado@exemplo.org.br")

    lanc_id = uuid4()
    assert (
        client.put(
            f"/api/v1/lancamentos/{lanc_id}",
            headers=headers,
            json={"categoria_codigo": "pregacao", "data": "2025-11-01", "quantidade": 2},
        ).status_code
        == 200
    )

    # Marca o relatório de 2025 como finalizado no banco
    db_session._sessao.execute(
        update(Relatorio)
        .where(Relatorio.pastor_id == pastor_id, Relatorio.ano == 2025)
        .values(status="finalizado")
    )
    db_session._sessao.commit()

    # Novo lançamento ou exclusão em 2025 deve retornar 409
    resp_novo = client.put(
        f"/api/v1/lancamentos/{uuid4()}",
        headers=headers,
        json={"categoria_codigo": "pregacao", "data": "2025-12-01", "quantidade": 1},
    )
    assert resp_novo.status_code == 409

    resp_del = client.delete(f"/api/v1/lancamentos/{lanc_id}", headers=headers)
    assert resp_del.status_code == 409
