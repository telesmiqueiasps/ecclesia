from uuid import uuid4

from app.services import pdf_service
from tests.conftest import gerar_token_teste


def _headers(par_chaves_rsa, pastor_id, email, nome="Rev. Teste"):
    token = gerar_token_teste(par_chaves_rsa, pastor_id=pastor_id, email=email, nome=nome)
    return {"Authorization": f"Bearer {token}"}


def test_pendencias_finalizar_reabrir_e_versoes(client, par_chaves_rsa):
    headers = _headers(par_chaves_rsa, uuid4(), "pdf.pastor@exemplo.org.br", "Rev. Carlos Lima")

    # Inicialmente há pendências
    pend_inicial = client.get("/api/v1/relatorios/2026/pendencias", headers=headers)
    assert pend_inicial.status_code == 200
    assert pend_inicial.json()["total_pendencias"] > 0

    # Preenche todos os campos obrigatórios e lançamentos
    client.patch(
        "/api/v1/relatorios/2026",
        headers=headers,
        json={
            "identificacao": {
                "sinodo": "Sínodo Exemplo",
                "sinodo_sigla": "SE",
                "presbiterio": "Presbitério Exemplo",
                "presbiterio_sigla": "PE",
                "nome": "Rev. Carlos Lima",
                "email": "pdf.pastor@exemplo.org.br",
                "estado_civil": "Casado",
                "dedicacao": "Integral",
                "ferias": "Regular",
            },
            "campo": {"igrejas": ["IP Exemplo"], "congregacoes": []},
            "local": "Recife - PE",
            "data_assinatura": "2026-12-22",
        },
    )
    for secao in ("A", "B", "C", "D"):
        client.put(
            f"/api/v1/relatorios/2026/avaliacoes/{secao}",
            headers=headers,
            json={
                "p1": f"P1 {secao}",
                "p2": f"P2 {secao}",
                "p3_resultado": "muito_bons",
                "p4": f"P4 {secao}",
                "p5": f"P5 {secao}",
            },
        )
    client.put(
        f"/api/v1/lancamentos/{uuid4()}",
        headers=headers,
        json={"categoria_codigo": "santa_ceia", "data": "2026-06-07", "quantidade": 12},
    )

    pend_zero = client.get("/api/v1/relatorios/2026/pendencias", headers=headers).json()
    assert pend_zero["total_pendencias"] == 0

    # Finaliza -> versão 1
    fin1 = client.post("/api/v1/relatorios/2026/finalizar", headers=headers)
    assert fin1.status_code == 200
    assert fin1.json()["status"] == "finalizado"
    assert fin1.json()["emissao"]["versao"] == 1

    # Editar enquanto finalizado retorna 409
    bloqueado = client.patch("/api/v1/relatorios/2026", headers=headers, json={"local": "Outro"})
    assert bloqueado.status_code == 409

    # Reabrir permite editar e gerar versão 2
    reabrir = client.post("/api/v1/relatorios/2026/reabrir", headers=headers)
    assert reabrir.status_code == 200
    assert reabrir.json()["status"] == "rascunho"

    editado = client.patch("/api/v1/relatorios/2026", headers=headers, json={"local": "Olinda - PE"})
    assert editado.status_code == 200

    fin2 = client.post("/api/v1/relatorios/2026/finalizar", headers=headers)
    assert fin2.status_code == 200
    assert fin2.json()["emissao"]["versao"] == 2

    emissoes = client.get("/api/v1/relatorios/2026/emissoes", headers=headers).json()
    assert [e["versao"] for e in emissoes] == [2, 1]


def test_renderizacao_html_e_endpoint_pdf(client, par_chaves_rsa, monkeypatch):
    headers = _headers(par_chaves_rsa, uuid4(), "template@exemplo.org.br", "Rev. Daniel Rocha")

    client.patch(
        "/api/v1/relatorios/2026",
        headers=headers,
        json={
            "identificacao": {"nome": "Rev. Daniel <script>alert(1)</script>", "sinodo": "Sínodo Sul"},
            "campo": {"igrejas": ["IP Sul"], "congregacoes": []},
            "local": "Curitiba - PR",
            "data_assinatura": "2026-12-23",
        },
    )

    # Valida HTML gerado em rascunho (com marca d'água e escape XSS)
    html_rascunho = pdf_service.renderizar_html_relatorio(
        {
            "ano": 2026,
            "identificacao": {"nome": "Rev. Daniel <script>alert(1)</script>", "sinodo": "Sínodo Sul"},
            "campo": {"igrejas": ["IP Sul"], "congregacoes": []},
            "avaliacoes": {},
            "totais": {"santa_ceia": 10},
            "outros_descricoes": [],
            "local": "Curitiba - PR",
            "data_assinatura": "2026-12-23",
        },
        eh_rascunho=True,
    )
    assert "RASCUNHO" in html_rascunho
    assert "CSM/IPB - 2022.v2.0" in html_rascunho
    assert "<script>" not in html_rascunho
    assert "&lt;script&gt;" in html_rascunho
    assert "23/12/2026" in html_rascunho

    # Valida HTML finalizado (sem marca d'água)
    html_final = pdf_service.renderizar_html_relatorio(
        {"ano": 2026, "identificacao": {}, "campo": {}, "avaliacoes": {}, "totais": {}},
        eh_rascunho=False,
    )
    assert "marca-rascunho" not in html_final

    # Valida endpoint GET /pdf (usa WeasyPrint real se disponível ou stub se sem Pango no Windows)
    try:
        from weasyprint import HTML  # noqa: F401
        weasy_ok = True
    except Exception:
        weasy_ok = False

    if not weasy_ok:
        monkeypatch.setattr(pdf_service, "gerar_pdf_bytes", lambda snapshot, eh_rascunho: b"%PDF-1.4\n%teste\n")

    resp_pdf = client.get("/api/v1/relatorios/2026/pdf", headers=headers)
    assert resp_pdf.status_code == 200
    assert resp_pdf.headers["content-type"] == "application/pdf"
    assert resp_pdf.content.startswith(b"%PDF")
