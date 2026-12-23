from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import UsuarioAutenticado, obter_usuario_atual
from app.core.db import get_db
from app.schemas.lancamento import CategoriaResposta
from app.services import lancamento_service

router = APIRouter(prefix="/categorias", tags=["categorias"])


@router.get("", response_model=list[CategoriaResposta])
async def listar_categorias(
    _usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> list[CategoriaResposta]:
    categorias = await lancamento_service.listar_categorias(db)
    return [CategoriaResposta.model_validate(c) for c in categorias]
