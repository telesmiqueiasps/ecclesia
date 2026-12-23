from uuid import uuid4

from tests.conftest import gerar_token_teste


def test_me_exige_autenticacao(client):
    resp = client.get("/api/v1/me")
    assert resp.status_code == 401


def test_me_rejeita_token_expirado_e_audiencia_invalida(client, par_chaves_rsa):
    pastor_id = uuid4()

    token_expirado = gerar_token_teste(
        par_chaves_rsa,
        pastor_id=pastor_id,
        email="joao.silva@exemplo.org.br",
        exp_offset=-60,
    )
    resp_exp = client.get("/api/v1/me", headers={"Authorization": f"Bearer {token_expirado}"})
    assert resp_exp.status_code == 401

    token_aud_errada = gerar_token_teste(
        par_chaves_rsa,
        pastor_id=pastor_id,
        email="joao.silva@exemplo.org.br",
        aud="anon",
    )
    resp_aud = client.get("/api/v1/me", headers={"Authorization": f"Bearer {token_aud_errada}"})
    assert resp_aud.status_code == 401


def test_me_cria_atualiza_e_isola_pastores(client, par_chaves_rsa):
    id_pastor_a = uuid4()
    id_pastor_b = uuid4()

    token_a = gerar_token_teste(
        par_chaves_rsa,
        pastor_id=id_pastor_a,
        email="pastor.a@exemplo.org.br",
        nome="Rev. Marcos Almeida",
    )
    token_b = gerar_token_teste(
        par_chaves_rsa,
        pastor_id=id_pastor_b,
        email="pastor.b@exemplo.org.br",
        nome="Rev. Lucas Pereira",
    )

    resp_a = client.get("/api/v1/me", headers={"Authorization": f"Bearer {token_a}"})
    assert resp_a.status_code == 200
    dados_a = resp_a.json()
    assert dados_a["id"] == str(id_pastor_a)
    assert dados_a["nome"] == "Rev. Marcos Almeida"
    assert dados_a["email"] == "pastor.a@exemplo.org.br"

    resp_patch_a = client.patch(
        "/api/v1/me",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"nome": "Rev. Marcos S. Almeida", "data_nascimento": "1982-05-14"},
    )
    assert resp_patch_a.status_code == 200
    assert resp_patch_a.json()["nome"] == "Rev. Marcos S. Almeida"
    assert resp_patch_a.json()["data_nascimento"] == "1982-05-14"

    # Pastor B vê somente os próprios dados, sem interferência do Pastor A
    resp_b = client.get("/api/v1/me", headers={"Authorization": f"Bearer {token_b}"})
    assert resp_b.status_code == 200
    dados_b = resp_b.json()
    assert dados_b["id"] == str(id_pastor_b)
    assert dados_b["nome"] == "Rev. Lucas Pereira"
    assert dados_b["email"] == "pastor.b@exemplo.org.br"
    assert dados_b["data_nascimento"] is None
