from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import UsuarioAutenticado, obter_usuario_atual
from app.core.db import get_db
from app.schemas.pastor import PastorAtualizacao, PastorResposta
from app.services import pastor_service

router = APIRouter(prefix="/me", tags=["pastor"])


@router.get("", response_model=PastorResposta)
async def obter_me(
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> PastorResposta:
    pastor = await pastor_service.obter_ou_criar_pastor(db, usuario)
    return PastorResposta.model_validate(pastor)


@router.patch("", response_model=PastorResposta)
async def atualizar_me(
    dados: PastorAtualizacao,
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> PastorResposta:
    pastor = await pastor_service.atualizar_pastor(db, usuario, dados)
    return PastorResposta.model_validate(pastor)
