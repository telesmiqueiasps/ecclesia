from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import UsuarioAutenticado, obter_usuario_atual
from app.core.db import get_db
from app.schemas.relatorio import (
    AnotacaoAtualizarEntrada,
    AnotacaoCriarEntrada,
    AnotacaoResposta,
)
from app.services import anotacao_service

router = APIRouter(prefix="/anotacoes", tags=["anotacoes"])


@router.get("", response_model=list[AnotacaoResposta])
async def listar_anotacoes(
    ano: int | None = Query(default=None, ge=2000, le=2100),
    secao: str | None = Query(default=None),
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> list[AnotacaoResposta]:
    return await anotacao_service.listar_anotacoes(db=db, usuario=usuario, ano=ano, secao=secao)


@router.post("", response_model=AnotacaoResposta, status_code=status.HTTP_201_CREATED)
async def criar_anotacao(
    dados: AnotacaoCriarEntrada,
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> AnotacaoResposta:
    return await anotacao_service.criar_anotacao(db=db, usuario=usuario, dados=dados)


@router.patch("/{anotacao_id}", response_model=AnotacaoResposta)
async def atualizar_anotacao(
    anotacao_id: UUID,
    dados: AnotacaoAtualizarEntrada,
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> AnotacaoResposta:
    return await anotacao_service.atualizar_anotacao(
        db=db,
        usuario=usuario,
        anotacao_id=anotacao_id,
        dados=dados,
    )


@router.delete("/{anotacao_id}", status_code=status.HTTP_204_NO_CONTENT)
async def excluir_anotacao(
    anotacao_id: UUID,
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> Response:
    await anotacao_service.excluir_anotacao(
        db=db,
        usuario=usuario,
        anotacao_id=anotacao_id,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
