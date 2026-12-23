from copy import deepcopy
from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import UsuarioAutenticado
from app.core.errors import AppError, ConflitoError
from app.models.avaliacao import Avaliacao
from app.models.relatorio import Relatorio
from app.schemas.relatorio import (
    AvaliacaoEntrada,
    AvaliacaoResposta,
    RelatorioAtualizacao,
    RelatorioDetalheResposta,
    RelatorioResumoResposta,
)
from app.services import pastor_service

SECOES_VALIDAS = ("A", "B", "C", "D")


def _contar_respondidas(av: Avaliacao | None) -> int:
    if av is None:
        return 0
    total = 0
    for valor in (av.p1, av.p2, av.p3_resultado, av.p4, av.p5):
        if valor is not None and str(valor).strip() != "":
            total += 1
    return total


def _normalizar_lista_textos(itens: list[str] | None) -> list[str]:
    if not itens:
        return []
    return [item.strip() for item in itens if item and item.strip()]


async def obter_ou_criar_relatorio(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    ano: int,
) -> Relatorio:
    pastor = await pastor_service.obter_ou_criar_pastor(db, usuario)

    consulta = select(Relatorio).where(
        Relatorio.pastor_id == usuario.pastor_id,
        Relatorio.ano == ano,
    )
    resultado = await db.execute(consulta)
    relatorio = resultado.scalar_one_or_none()
    if relatorio is not None:
        return relatorio

    # Novo ano herda identificação e campo do ano anterior mais recente, se existir
    consulta_anterior = (
        select(Relatorio)
        .where(Relatorio.pastor_id == usuario.pastor_id, Relatorio.ano < ano)
        .order_by(Relatorio.ano.desc())
        .limit(1)
    )
    res_anterior = await db.execute(consulta_anterior)
    anterior = res_anterior.scalar_one_or_none()

    if anterior is not None:
        identificacao = deepcopy(anterior.identificacao) if anterior.identificacao else {}
        campo = deepcopy(anterior.campo) if anterior.campo else {}
    else:
        identificacao = {}
        if pastor.nome:
            identificacao["nome"] = pastor.nome
        if pastor.email:
            identificacao["email"] = pastor.email
        if pastor.data_nascimento:
            identificacao["aniversario"] = pastor.data_nascimento.isoformat()
        campo = {"igrejas": [], "congregacoes": []}

    relatorio = Relatorio(
        pastor_id=usuario.pastor_id,
        ano=ano,
        status="rascunho",
        identificacao=identificacao,
        campo=campo,
    )
    db.add(relatorio)
    await db.commit()
    await db.refresh(relatorio)
    return relatorio


async def buscar_relatorio_por_ano(
    db: AsyncSession,
    pastor_id: UUID,
    ano: int,
) -> Relatorio | None:
    consulta = select(Relatorio).where(
        Relatorio.pastor_id == pastor_id,
        Relatorio.ano == ano,
    )
    resultado = await db.execute(consulta)
    return resultado.scalar_one_or_none()


async def listar_relatorios(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
) -> list[RelatorioResumoResposta]:
    consulta = (
        select(Relatorio)
        .where(Relatorio.pastor_id == usuario.pastor_id)
        .order_by(Relatorio.ano.desc())
    )
    resultado = await db.execute(consulta)
    return [
        RelatorioResumoResposta(
            id=r.id,
            ano=r.ano,
            status=r.status,
            atualizado_em=r.atualizado_em,
        )
        for r in resultado.scalars().all()
    ]


async def obter_relatorio_detalhado(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    ano: int,
) -> RelatorioDetalheResposta:
    relatorio = await obter_ou_criar_relatorio(db, usuario, ano)

    consulta_av = select(Avaliacao).where(Avaliacao.relatorio_id == relatorio.id)
    resultado_av = await db.execute(consulta_av)
    por_secao = {av.secao: av for av in resultado_av.scalars().all()}

    avaliacoes: dict[str, AvaliacaoResposta] = {}
    for secao in SECOES_VALIDAS:
        av = por_secao.get(secao)
        avaliacoes[secao] = AvaliacaoResposta(
            secao=secao,
            p1=av.p1 if av else None,
            p2=av.p2 if av else None,
            p3_resultado=av.p3_resultado if av else None,
            p4=av.p4 if av else None,
            p5=av.p5 if av else None,
            respondidas=_contar_respondidas(av),
            atualizado_em=av.atualizado_em if av else None,
        )

    return RelatorioDetalheResposta(
        id=relatorio.id,
        pastor_id=relatorio.pastor_id,
        ano=relatorio.ano,
        status=relatorio.status,
        identificacao=relatorio.identificacao or {},
        campo=relatorio.campo or {"igrejas": [], "congregacoes": []},
        ministerio_art37=relatorio.ministerio_art37,
        atuacao_conciliar=relatorio.atuacao_conciliar,
        outras_atividades=relatorio.outras_atividades,
        outras_atividades_resultado=relatorio.outras_atividades_resultado,
        outras_informacoes=relatorio.outras_informacoes,
        local=relatorio.local,
        data_assinatura=relatorio.data_assinatura,
        atualizado_em=relatorio.atualizado_em,
        avaliacoes=avaliacoes,
    )


async def atualizar_relatorio(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    ano: int,
    dados: RelatorioAtualizacao,
) -> RelatorioDetalheResposta:
    relatorio = await obter_ou_criar_relatorio(db, usuario, ano)
    if relatorio.status == "finalizado":
        raise ConflitoError(
            f"O relatório de {ano} está finalizado. Reabra o relatório para editar."
        )

    campos = dados.model_fields_set

    if "identificacao" in campos and dados.identificacao is not None:
        ident_dict = dados.identificacao.model_dump()
        ident_dict["filhos"] = _normalizar_lista_textos(ident_dict.get("filhos"))
        if ident_dict.get("uf"):
            ident_dict["uf"] = ident_dict["uf"].strip().upper()
        relatorio.identificacao = ident_dict

    if "campo" in campos and dados.campo is not None:
        campo_dict = dados.campo.model_dump()
        campo_dict["igrejas"] = _normalizar_lista_textos(campo_dict.get("igrejas"))
        campo_dict["congregacoes"] = _normalizar_lista_textos(campo_dict.get("congregacoes"))
        relatorio.campo = campo_dict

    for nome_campo in (
        "ministerio_art37",
        "atuacao_conciliar",
        "outras_atividades",
        "outras_atividades_resultado",
        "outras_informacoes",
        "local",
        "data_assinatura",
    ):
        if nome_campo in campos:
            setattr(relatorio, nome_campo, getattr(dados, nome_campo))

    relatorio.atualizado_em = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(relatorio)
    return await obter_relatorio_detalhado(db, usuario, ano)


async def salvar_avaliacao(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    ano: int,
    secao: str,
    dados: AvaliacaoEntrada,
) -> AvaliacaoResposta:
    secao_norm = secao.strip().upper()
    if secao_norm not in SECOES_VALIDAS:
        raise AppError("Seção inválida. Use A, B, C ou D.", codigo="secao_invalida", status_code=422)

    relatorio = await obter_ou_criar_relatorio(db, usuario, ano)
    if relatorio.status == "finalizado":
        raise ConflitoError(
            f"O relatório de {ano} está finalizado. Reabra o relatório para editar."
        )

    consulta = select(Avaliacao).where(
        Avaliacao.relatorio_id == relatorio.id,
        Avaliacao.secao == secao_norm,
    )
    av = await db.scalar(consulta)
    agora = datetime.now(timezone.utc)

    if av is None:
        av = Avaliacao(
            relatorio_id=relatorio.id,
            secao=secao_norm,
            p1=dados.p1,
            p2=dados.p2,
            p3_resultado=dados.p3_resultado,
            p4=dados.p4,
            p5=dados.p5,
            atualizado_em=agora,
        )
        db.add(av)
    else:
        av.p1 = dados.p1
        av.p2 = dados.p2
        av.p3_resultado = dados.p3_resultado
        av.p4 = dados.p4
        av.p5 = dados.p5
        av.atualizado_em = agora

    relatorio.atualizado_em = agora
    await db.commit()
    await db.refresh(av)

    return AvaliacaoResposta(
        secao=av.secao,
        p1=av.p1,
        p2=av.p2,
        p3_resultado=av.p3_resultado,
        p4=av.p4,
        p5=av.p5,
        respondidas=_contar_respondidas(av),
        atualizado_em=av.atualizado_em,
    )
