from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import UsuarioAutenticado
from app.core.errors import ConflitoError, NaoEncontradoError
from app.models.emissao import Emissao
from app.models.lancamento import Lancamento
from app.models.relatorio import Relatorio
from app.schemas.emissao import (
    EmissaoResumoResposta,
    FinalizacaoResposta,
    PendenciaItem,
    PendenciasResposta,
)
from app.services import lancamento_service, relatorio_service

ROTULOS_SECOES = {
    "A": "A. Liderança Pastoral",
    "B": "B. Nutrição Espiritual",
    "C": "C. Assistência Pastoral",
    "D": "D. Proteção Pastoral",
}


async def calcular_pendencias(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    ano: int,
) -> PendenciasResposta:
    rel = await relatorio_service.obter_relatorio_detalhado(db, usuario, ano)
    ident = rel.identificacao or {}
    campo = rel.campo or {}
    itens: list[PendenciaItem] = []

    if not str(ident.get("sinodo") or "").strip():
        itens.append(PendenciaItem(secao="Cabeçalho", campo="sinodo", mensagem="Informe o Sínodo.", rota="/identificacao"))
    if not str(ident.get("presbiterio") or "").strip():
        itens.append(PendenciaItem(secao="Cabeçalho", campo="presbiterio", mensagem="Informe o Presbitério.", rota="/identificacao"))
    if not str(ident.get("nome") or "").strip():
        itens.append(PendenciaItem(secao="I. Identificação", campo="nome", mensagem="Informe o nome do ministro.", rota="/identificacao"))
    if not str(ident.get("email") or "").strip():
        itens.append(PendenciaItem(secao="I. Identificação", campo="email", mensagem="Informe o e-mail.", rota="/identificacao"))
    if not ident.get("estado_civil"):
        itens.append(PendenciaItem(secao="I. Identificação", campo="estado_civil", mensagem="Selecione o estado civil.", rota="/identificacao"))
    if not ident.get("dedicacao"):
        itens.append(PendenciaItem(secao="I. Identificação", campo="dedicacao", mensagem="Selecione a dedicação ao ministério.", rota="/identificacao"))
    if not ident.get("ferias"):
        itens.append(PendenciaItem(secao="I. Identificação", campo="ferias", mensagem="Selecione a situação de férias.", rota="/identificacao"))

    igrejas = campo.get("igrejas") or []
    congregacoes = campo.get("congregacoes") or []
    if len(igrejas) == 0 and len(congregacoes) == 0:
        itens.append(
            PendenciaItem(
                secao="II. Campo de Trabalho",
                campo="campo",
                mensagem="Informe ao menos uma igreja ou congregação.",
                rota="/identificacao",
            )
        )

    for letra in ("A", "B", "C", "D"):
        av = rel.avaliacoes.get(letra)
        faltando = 5 - (av.respondidas if av else 0)
        if faltando > 0:
            itens.append(
                PendenciaItem(
                    secao=ROTULOS_SECOES[letra],
                    campo=f"secao_{letra}",
                    mensagem=f"Faltam {faltando} de 5 itens nesta seção.",
                    rota=f"/secao/{letra}",
                )
            )

    if not str(rel.local or "").strip():
        itens.append(
            PendenciaItem(
                secao="Fechamento",
                campo="local",
                mensagem="Informe o local para assinatura.",
                rota="/outras",
            )
        )
    if not rel.data_assinatura:
        itens.append(
            PendenciaItem(
                secao="Fechamento",
                campo="data_assinatura",
                mensagem="Informe a data para assinatura.",
                rota="/outras",
            )
        )

    return PendenciasResposta(
        ano=rel.ano,
        status=rel.status,
        total_pendencias=len(itens),
        itens=itens,
    )


async def montar_snapshot_relatorio(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    ano: int,
) -> dict:
    rel = await relatorio_service.obter_relatorio_detalhado(db, usuario, ano)
    totais = await lancamento_service.calcular_totais(db, usuario, ano)

    # Coleta descrições dos lançamentos na categoria 'outros' (Doutrinação)
    consulta_outros = (
        select(Lancamento.observacao, Lancamento.quantidade)
        .join(Relatorio, Lancamento.relatorio_id == Relatorio.id)
        .where(
            Lancamento.pastor_id == usuario.pastor_id,
            Relatorio.pastor_id == usuario.pastor_id,
            Relatorio.ano == ano,
            Lancamento.categoria_codigo == "outros",
            Lancamento.excluido_em.is_(None),
        )
        .order_by(Lancamento.data.asc())
    )
    res_outros = await db.execute(consulta_outros)
    descricoes_outros = [
        f"{obs.strip()} ({qtd})" if obs and obs.strip() else f"Outros ({qtd})"
        for obs, qtd in res_outros.all()
    ]

    totais_por_codigo = {c.codigo: c.total for c in totais.categorias}

    return {
        "ano": rel.ano,
        "status": rel.status,
        "identificacao": rel.identificacao or {},
        "campo": rel.campo or {"igrejas": [], "congregacoes": []},
        "avaliacoes": {
            letra: {
                "p1": av.p1 or "",
                "p2": av.p2 or "",
                "p3_resultado": av.p3_resultado,
                "p4": av.p4 or "",
                "p5": av.p5 or "",
            }
            for letra, av in rel.avaliacoes.items()
        },
        "ministerio_art37": rel.ministerio_art37 or "",
        "atuacao_conciliar": rel.atuacao_conciliar or "",
        "outras_atividades": rel.outras_atividades or "",
        "outras_atividades_resultado": rel.outras_atividades_resultado,
        "outras_informacoes": rel.outras_informacoes or "",
        "local": rel.local or "",
        "data_assinatura": rel.data_assinatura.isoformat() if rel.data_assinatura else None,
        "totais": totais_por_codigo,
        "outros_descricoes": descricoes_outros,
    }


async def finalizar_relatorio(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    ano: int,
) -> FinalizacaoResposta:
    relatorio = await relatorio_service.obter_ou_criar_relatorio(db, usuario, ano)
    if relatorio.status == "finalizado":
        raise ConflitoError(f"O relatório de {ano} já está finalizado.")

    snapshot = await montar_snapshot_relatorio(db, usuario, ano)
    snapshot["status"] = "finalizado"

    ultima_versao = await db.scalar(
        select(func.coalesce(func.max(Emissao.versao), 0)).where(Emissao.relatorio_id == relatorio.id)
    )
    nova_versao = int(ultima_versao or 0) + 1
    agora = datetime.now(timezone.utc)

    emissao = Emissao(
        relatorio_id=relatorio.id,
        versao=nova_versao,
        snapshot=snapshot,
        emitido_em=agora,
    )
    relatorio.status = "finalizado"
    relatorio.atualizado_em = agora
    db.add(emissao)
    await db.commit()
    await db.refresh(emissao)

    return FinalizacaoResposta(
        ano=ano,
        status=relatorio.status,
        emissao=EmissaoResumoResposta.model_validate(emissao),
    )


async def reabrir_relatorio(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    ano: int,
) -> dict:
    relatorio = await relatorio_service.obter_ou_criar_relatorio(db, usuario, ano)
    if relatorio.status != "finalizado":
        return {"ano": ano, "status": relatorio.status}

    relatorio.status = "rascunho"
    relatorio.atualizado_em = datetime.now(timezone.utc)
    await db.commit()
    return {"ano": ano, "status": relatorio.status}


async def listar_emissoes(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    ano: int,
) -> list[EmissaoResumoResposta]:
    relatorio = await relatorio_service.buscar_relatorio_por_ano(db, usuario.pastor_id, ano)
    if relatorio is None:
        return []

    consulta = (
        select(Emissao)
        .where(Emissao.relatorio_id == relatorio.id)
        .order_by(Emissao.versao.desc())
    )
    resultado = await db.execute(consulta)
    return [EmissaoResumoResposta.model_validate(e) for e in resultado.scalars().all()]


async def obter_dados_para_pdf(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    ano: int,
    versao: int | None = None,
) -> tuple[dict, bool]:
    """Retorna (snapshot_dict, eh_rascunho)."""
    relatorio = await relatorio_service.obter_ou_criar_relatorio(db, usuario, ano)

    if versao is not None:
        emissao = await db.scalar(
            select(Emissao).where(
                Emissao.relatorio_id == relatorio.id,
                Emissao.versao == versao,
            )
        )
        if emissao is None:
            raise NaoEncontradoError(f"Emissão versão {versao} não encontrada para {ano}.")
        return emissao.snapshot, False

    if relatorio.status == "finalizado":
        ultima = await db.scalar(
            select(Emissao)
            .where(Emissao.relatorio_id == relatorio.id)
            .order_by(Emissao.versao.desc())
            .limit(1)
        )
        if ultima is not None:
            return ultima.snapshot, False

    snapshot = await montar_snapshot_relatorio(db, usuario, ano)
    return snapshot, True
