from uuid import uuid4

from tests.conftest import gerar_token_teste


def _headers(par_chaves_rsa, pastor_id, email, nome="Rev. Teste"):
    token = gerar_token_teste(par_chaves_rsa, pastor_id=pastor_id, email=email, nome=nome)
    return {"Authorization": f"Bearer {token}"}


def test_salvar_e_recarregar_todos_os_campos_da_secao_5(client, par_chaves_rsa):
    headers = _headers(par_chaves_rsa, uuid4(), "relatorio@exemplo.org.br", "Rev. André Costa")

    payload = {
        "identificacao": {
            "sinodo": "Sínodo Central",
            "sinodo_sigla": "SC",
            "presbiterio": "Presbitério Modelo",
            "presbiterio_sigla": "PMO",
            "nome": "Rev. André Costa",
            "aniversario": "1980-04-12",
            "email": "relatorio@exemplo.org.br",
            "estado_civil": "Casado",
            "conjuge": "Maria Costa",
            "filhos": ["Pedro Costa", "Ana Costa"],
            "numero_dependentes": 3,
            "endereco": "Rua das Flores, 100",
            "bairro": "Centro",
            "cidade": "Campinas",
            "uf": "sp",
            "cep": "13010-000",
            "dedicacao": "Integral",
            "ferias": "Regular",
            "aposentadoria_oficial": False,
            "aposentadoria_privada": False,
            "plano_saude": True,
            "contribui_inss_congruas": True,
            "contribui_previdencia_privada": False,
            "congruas_piso_presbiterio": True,
        },
        "campo": {
            "igrejas": ["Igreja Presbiteriana Central"],
            "congregacoes": ["Congregação Esperança", "Ponto de Pregação Norte"],
        },
        "ministerio_art37": "Atuação na capelania hospitalar municipal.",
        "atuacao_conciliar": "Secretário Executivo do Presbitério Modelo.",
        "outras_atividades": "Participação no congresso teológico regional.",
        "outras_atividades_resultado": "muito_bons",
        "outras_informacoes": "Nenhuma observação adicional.",
        "local": "Campinas - SP",
        "data_assinatura": "2026-12-20",
    }

    resp_patch = client.patch("/api/v1/relatorios/2026", headers=headers, json=payload)
    assert resp_patch.status_code == 200
    dados = resp_patch.json()
    assert dados["identificacao"]["uf"] == "SP"
    assert dados["identificacao"]["filhos"] == ["Pedro Costa", "Ana Costa"]
    assert dados["campo"]["igrejas"] == ["Igreja Presbiteriana Central"]
    assert dados["outras_atividades_resultado"] == "muito_bons"

    # Salva avaliações A, B, C, D
    for secao in ("A", "B", "C", "D"):
        r_av = client.put(
            f"/api/v1/relatorios/2026/avaliacoes/{secao}",
            headers=headers,
            json={
                "p1": f"Desafios da seção {secao}",
                "p2": f"Atuação na seção {secao}",
                "p3_resultado": "razoaveis",
                "p4": f"Iniciativas igreja {secao}",
                "p5": f"Preparação pessoal {secao}",
            },
        )
        assert r_av.status_code == 200
        assert r_av.json()["respondidas"] == 5

    # Recarrega o relatório completo e confere tudo
    resp_get = client.get("/api/v1/relatorios/2026", headers=headers)
    assert resp_get.status_code == 200
    recarregado = resp_get.json()
    assert recarregado["identificacao"]["presbiterio_sigla"] == "PMO"
    assert recarregado["ministerio_art37"] == "Atuação na capelania hospitalar municipal."
    assert recarregado["atuacao_conciliar"] == "Secretário Executivo do Presbitério Modelo."
    assert recarregado["local"] == "Campinas - SP"
    assert recarregado["data_assinatura"] == "2026-12-20"
    for secao in ("A", "B", "C", "D"):
        assert recarregado["avaliacoes"][secao]["respondidas"] == 5
        assert recarregado["avaliacoes"][secao]["p3_resultado"] == "razoaveis"

    # Novo ano (2027) herda identificação e campo do ano anterior (2026)
    resp_2027 = client.get("/api/v1/relatorios/2027", headers=headers)
    assert resp_2027.status_code == 200
    dados_2027 = resp_2027.json()
    assert dados_2027["identificacao"]["cidade"] == "Campinas"
    assert dados_2027["campo"]["igrejas"] == ["Igreja Presbiteriana Central"]
    assert dados_2027["avaliacoes"]["A"]["respondidas"] == 0


def test_anotacoes_crud_e_isolamento_entre_pastores(client, par_chaves_rsa):
    headers_a = _headers(par_chaves_rsa, uuid4(), "pa.rel@exemplo.org.br", "Rev. A")
    headers_b = _headers(par_chaves_rsa, uuid4(), "pb.rel@exemplo.org.br", "Rev. B")

    # Pastor A cria anotação na seção A
    resp_criar = client.post(
        "/api/v1/anotacoes",
        headers=headers_a,
        json={"ano": 2026, "secao": "A", "texto": "Treinamento do Conselho em março", "data": "2026-03-15"},
    )
    assert resp_criar.status_code == 201
    anot_id = resp_criar.json()["id"]

    # Pastor A lista e edita
    lista_a = client.get("/api/v1/anotacoes?ano=2026&secao=A", headers=headers_a).json()
    assert len(lista_a) == 1
    assert lista_a[0]["texto"] == "Treinamento do Conselho em março"

    resp_upd = client.patch(
        f"/api/v1/anotacoes/{anot_id}",
        headers=headers_a,
        json={"texto": "Treinamento do Conselho e Junta Diaconal em março"},
    )
    assert resp_upd.status_code == 200
    assert "Junta Diaconal" in resp_upd.json()["texto"]

    # Pastor B não vê, não edita e não exclui anotação do Pastor A
    assert client.get("/api/v1/anotacoes?ano=2026", headers=headers_b).json() == []
    assert (
        client.patch(f"/api/v1/anotacoes/{anot_id}", headers=headers_b, json={"texto": "invasão"}).status_code
        == 404
    )
    assert client.delete(f"/api/v1/anotacoes/{anot_id}", headers=headers_b).status_code == 404

    # Pastor A exclui sua anotação
    assert client.delete(f"/api/v1/anotacoes/{anot_id}", headers=headers_a).status_code == 204
    assert client.get("/api/v1/anotacoes?ano=2026&secao=A", headers=headers_a).json() == []
