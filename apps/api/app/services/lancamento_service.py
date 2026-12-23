from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import extract, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import UsuarioAutenticado
from app.core.errors import AppError, ConflitoError, NaoEncontradoError, ProibidoError
from app.models.categoria import Categoria
from app.models.lancamento import Lancamento
from app.models.relatorio import Relatorio
from app.schemas.lancamento import (
    LancamentoEntrada,
    LancamentoResposta,
    TotalCategoriaResposta,
    TotaisRelatorioResposta,
)
from app.services import relatorio_service

GRUPOS_ORDEM = {"atos": 1, "doutrinacao": 2, "visitas": 3}


async def listar_categorias(db: AsyncSession) -> list[Categoria]:
    consulta = select(Categoria).where(Categoria.ativa.is_(True))
    resultado = await db.execute(consulta)
    categorias = list(resultado.scalars().all())
    categorias.sort(key=lambda c: (GRUPOS_ORDEM.get(c.grupo, 99), c.ordem))
    return categorias


async def salvar_lancamento(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    lancamento_id: UUID,
    dados: LancamentoEntrada,
) -> LancamentoResposta:
    categoria = await db.scalar(
        select(Categoria).where(Categoria.codigo == dados.categoria_codigo, Categoria.ativa.is_(True))
    )
    if categoria is None:
        raise AppError("Categoria inválida.", codigo="categoria_invalida", status_code=422)

    ano_destino = dados.data.year
    relatorio_destino = await relatorio_service.obter_ou_criar_relatorio(db, usuario, ano_destino)
    if relatorio_destino.status == "finalizado":
        raise ConflitoError(
            f"O relatório de {ano_destino} está finalizado. Reabra o relatório para alterar lançamentos."
        )

    existente = await db.scalar(select(Lancamento).where(Lancamento.id == lancamento_id))
    if existente is not None:
        if existente.pastor_id != usuario.pastor_id:
            raise ProibidoError("Você não tem permissão para alterar este lançamento.")

        # Se o lançamento pertencia a um relatório já finalizado, impede alteração
        if existente.relatorio_id != relatorio_destino.id:
            relatorio_origem = await db.scalar(
                select(Relatorio).where(
                    Relatorio.id == existente.relatorio_id,
                    Relatorio.pastor_id == usuario.pastor_id,
                )
            )
            if relatorio_origem is not None and relatorio_origem.status == "finalizado":
                raise ConflitoError(
                    f"O relatório de {relatorio_origem.ano} está finalizado. Reabra o relatório para alterar lançamentos."
                )

        existente.relatorio_id = relatorio_destino.id
        existente.categoria_codigo = categoria.codigo
        existente.data = dados.data
        existente.quantidade = dados.quantidade
        existente.observacao = dados.observacao.strip() if dados.observacao else None
        existente.excluido_em = None
        existente.atualizado_em = datetime.now(timezone.utc)
        lancamento = existente
    else:
        lancamento = Lancamento(
            id=lancamento_id,
            pastor_id=usuario.pastor_id,
            relatorio_id=relatorio_destino.id,
            categoria_codigo=categoria.codigo,
            data=dados.data,
            quantidade=dados.quantidade,
            observacao=dados.observacao.strip() if dados.observacao else None,
        )
        db.add(lancamento)

    await db.commit()
    await db.refresh(lancamento)

    return LancamentoResposta(
        id=lancamento.id,
        pastor_id=lancamento.pastor_id,
        relatorio_id=lancamento.relatorio_id,
        ano=ano_destino,
        categoria_codigo=categoria.codigo,
        categoria_rotulo=categoria.rotulo,
        grupo=categoria.grupo,
        data=lancamento.data,
        quantidade=lancamento.quantidade,
        observacao=lancamento.observacao,
        criado_em=lancamento.criado_em,
        atualizado_em=lancamento.atualizado_em,
    )


async def listar_lancamentos(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    ano: int | None = None,
    grupo: str | None = None,
    mes: int | None = None,
    categoria_codigo: str | None = None,
    limite: int | None = None,
) -> list[LancamentoResposta]:
    if mes is not None and (mes < 1 or mes > 12):
        raise AppError("Mês inválido. Informe um valor entre 1 e 12.", codigo="mes_invalido", status_code=422)

    consulta = (
        select(Lancamento, Categoria, Relatorio.ano)
        .join(Categoria, Lancamento.categoria_codigo == Categoria.codigo)
        .join(Relatorio, Lancamento.relatorio_id == Relatorio.id)
        .where(
            Lancamento.pastor_id == usuario.pastor_id,
            Relatorio.pastor_id == usuario.pastor_id,
            Lancamento.excluido_em.is_(None),
        )
    )

    if ano is not None:
        consulta = consulta.where(Relatorio.ano == ano)
    if grupo:
        consulta = consulta.where(Categoria.grupo == grupo)
    if mes is not None:
        consulta = consulta.where(extract("month", Lancamento.data) == mes)
    if categoria_codigo:
        consulta = consulta.where(Lancamento.categoria_codigo == categoria_codigo)

    consulta = consulta.order_by(Lancamento.data.desc(), Lancamento.criado_em.desc())
    if limite is not None:
        consulta = consulta.limit(limite)

    resultado = await db.execute(consulta)
    itens: list[LancamentoResposta] = []
    for lancamento, categoria, ano_rel in resultado.all():
        itens.append(
            LancamentoResposta(
                id=lancamento.id,
                pastor_id=lancamento.pastor_id,
                relatorio_id=lancamento.relatorio_id,
                ano=ano_rel,
                categoria_codigo=categoria.codigo,
                categoria_rotulo=categoria.rotulo,
                grupo=categoria.grupo,
                data=lancamento.data,
                quantidade=lancamento.quantidade,
                observacao=lancamento.observacao,
                criado_em=lancamento.criado_em,
                atualizado_em=lancamento.atualizado_em,
            )
        )
    return itens


async def excluir_lancamento(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    lancamento_id: UUID,
) -> None:
    consulta = select(Lancamento).where(
        Lancamento.id == lancamento_id,
        Lancamento.pastor_id == usuario.pastor_id,
        Lancamento.excluido_em.is_(None),
    )
    lancamento = await db.scalar(consulta)
    if lancamento is None:
        raise NaoEncontradoError("Lançamento não encontrado.")

    relatorio = await db.scalar(
        select(Relatorio).where(
            Relatorio.id == lancamento.relatorio_id,
            Relatorio.pastor_id == usuario.pastor_id,
        )
    )
    if relatorio is not None and relatorio.status == "finalizado":
        raise ConflitoError(
            f"O relatório de {relatorio.ano} está finalizado. Reabra o relatório para excluir lançamentos."
        )

    agora = datetime.now(timezone.utc)
    lancamento.excluido_em = agora
    lancamento.atualizado_em = agora
    await db.commit()


async def calcular_totais(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    ano: int,
) -> TotaisRelatorioResposta:
    categorias = await listar_categorias(db)

    consulta_somas = (
        select(Lancamento.categoria_codigo, func.coalesce(func.sum(Lancamento.quantidade), 0))
        .join(Relatorio, Lancamento.relatorio_id == Relatorio.id)
        .where(
            Lancamento.pastor_id == usuario.pastor_id,
            Relatorio.pastor_id == usuario.pastor_id,
            Relatorio.ano == ano,
            Lancamento.excluido_em.is_(None),
        )
        .group_by(Lancamento.categoria_codigo)
    )
    resultado = await db.execute(consulta_somas)
    soma_por_codigo = {codigo: int(total) for codigo, total in resultado.all()}

    totais_por_grupo = {"atos": 0, "doutrinacao": 0, "visitas": 0}
    itens_totais: list[TotalCategoriaResposta] = []
    total_geral = 0

    for cat in categorias:
        valor = soma_por_codigo.get(cat.codigo, 0)
        totais_por_grupo[cat.grupo] = totais_por_grupo.get(cat.grupo, 0) + valor
        total_geral += valor
        itens_totais.append(
            TotalCategoriaResposta(
                codigo=cat.codigo,
                grupo=cat.grupo,
                rotulo=cat.rotulo,
                ordem=cat.ordem,
                total=valor,
            )
        )

    return TotaisRelatorioResposta(
        ano=ano,
        total_geral=total_geral,
        totais_por_grupo=totais_por_grupo,
        categorias=itens_totais,
    )
