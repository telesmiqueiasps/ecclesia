from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import UsuarioAutenticado, obter_usuario_atual
from app.core.db import get_db
from app.schemas.lancamento import LancamentoEntrada, LancamentoResposta
from app.services import lancamento_service

router = APIRouter(prefix="/lancamentos", tags=["lancamentos"])


@router.get("", response_model=list[LancamentoResposta])
async def listar_lancamentos(
    ano: int | None = Query(default=None, ge=2000, le=2100),
    grupo: str | None = Query(default=None),
    mes: int | None = Query(default=None, ge=1, le=12),
    categoria_codigo: str | None = Query(default=None),
    limite: int | None = Query(default=None, ge=1, le=500),
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> list[LancamentoResposta]:
    return await lancamento_service.listar_lancamentos(
        db=db,
        usuario=usuario,
        ano=ano,
        grupo=grupo,
        mes=mes,
        categoria_codigo=categoria_codigo,
        limite=limite,
    )


@router.put("/{lancamento_id}", response_model=LancamentoResposta)
async def salvar_lancamento(
    lancamento_id: UUID,
    dados: LancamentoEntrada,
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> LancamentoResposta:
    return await lancamento_service.salvar_lancamento(
        db=db,
        usuario=usuario,
        lancamento_id=lancamento_id,
        dados=dados,
    )


@router.delete("/{lancamento_id}", status_code=status.HTTP_204_NO_CONTENT)
async def excluir_lancamento(
    lancamento_id: UUID,
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> Response:
    await lancamento_service.excluir_lancamento(
        db=db,
        usuario=usuario,
        lancamento_id=lancamento_id,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
