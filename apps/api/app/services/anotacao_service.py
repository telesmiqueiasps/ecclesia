from datetime import date
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import UsuarioAutenticado
from app.core.errors import AppError, NaoEncontradoError
from app.models.anotacao import Anotacao
from app.models.relatorio import Relatorio
from app.schemas.relatorio import (
    AnotacaoAtualizarEntrada,
    AnotacaoCriarEntrada,
    AnotacaoResposta,
)
from app.services import relatorio_service

SECOES_ANOTACAO = {"A", "B", "C", "D", "art37", "IV", "V"}


def _validar_secao_anotacao(secao: str) -> str:
    valor = secao.strip()
    if valor.upper() in {"A", "B", "C", "D", "IV", "V"}:
        valor = valor.upper()
    elif valor.lower() == "art37":
        valor = "art37"
    if valor not in SECOES_ANOTACAO:
        raise AppError("Seção de anotação inválida.", codigo="secao_invalida", status_code=422)
    return valor


async def listar_anotacoes(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    ano: int | None = None,
    secao: str | None = None,
) -> list[AnotacaoResposta]:
    consulta = (
        select(Anotacao, Relatorio.ano)
        .join(Relatorio, Anotacao.relatorio_id == Relatorio.id)
        .where(
            Anotacao.pastor_id == usuario.pastor_id,
            Relatorio.pastor_id == usuario.pastor_id,
        )
    )
    if ano is not None:
        consulta = consulta.where(Relatorio.ano == ano)
    if secao:
        secao_norm = _validar_secao_anotacao(secao)
        consulta = consulta.where(Anotacao.secao == secao_norm)

    consulta = consulta.order_by(Anotacao.data.desc(), Anotacao.criado_em.desc())
    resultado = await db.execute(consulta)
    return [
        AnotacaoResposta(
            id=anot.id,
            pastor_id=anot.pastor_id,
            relatorio_id=anot.relatorio_id,
            ano=ano_rel,
            secao=anot.secao,
            texto=anot.texto,
            data=anot.data,
            criado_em=anot.criado_em,
        )
        for anot, ano_rel in resultado.all()
    ]


async def criar_anotacao(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    dados: AnotacaoCriarEntrada,
) -> AnotacaoResposta:
    secao = _validar_secao_anotacao(dados.secao)
    relatorio = await relatorio_service.obter_ou_criar_relatorio(db, usuario, dados.ano)

    anotacao = Anotacao(
        pastor_id=usuario.pastor_id,
        relatorio_id=relatorio.id,
        secao=secao,
        texto=dados.texto.strip(),
        data=dados.data or date.today(),
    )
    db.add(anotacao)
    await db.commit()
    await db.refresh(anotacao)

    return AnotacaoResposta(
        id=anotacao.id,
        pastor_id=anotacao.pastor_id,
        relatorio_id=anotacao.relatorio_id,
        ano=relatorio.ano,
        secao=anotacao.secao,
        texto=anotacao.texto,
        data=anotacao.data,
        criado_em=anotacao.criado_em,
    )


async def atualizar_anotacao(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    anotacao_id: UUID,
    dados: AnotacaoAtualizarEntrada,
) -> AnotacaoResposta:
    consulta = (
        select(Anotacao, Relatorio.ano)
        .join(Relatorio, Anotacao.relatorio_id == Relatorio.id)
        .where(
            Anotacao.id == anotacao_id,
            Anotacao.pastor_id == usuario.pastor_id,
        )
    )
    resultado = await db.execute(consulta)
    par = resultado.one_or_none()
    if par is None:
        raise NaoEncontradoError("Anotação não encontrada.")

    anotacao, ano_rel = par
    campos = dados.model_fields_set
    if "texto" in campos and dados.texto is not None:
        anotacao.texto = dados.texto.strip()
    if "data" in campos and dados.data is not None:
        anotacao.data = dados.data
    if "secao" in campos and dados.secao is not None:
        anotacao.secao = _validar_secao_anotacao(dados.secao)

    await db.commit()
    await db.refresh(anotacao)

    return AnotacaoResposta(
        id=anotacao.id,
        pastor_id=anotacao.pastor_id,
        relatorio_id=anotacao.relatorio_id,
        ano=ano_rel,
        secao=anotacao.secao,
        texto=anotacao.texto,
        data=anotacao.data,
        criado_em=anotacao.criado_em,
    )


async def excluir_anotacao(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    anotacao_id: UUID,
) -> None:
    consulta = select(Anotacao).where(
        Anotacao.id == anotacao_id,
        Anotacao.pastor_id == usuario.pastor_id,
    )
    anotacao = await db.scalar(consulta)
    if anotacao is None:
        raise NaoEncontradoError("Anotação não encontrada.")

    await db.delete(anotacao)
    await db.commit()
