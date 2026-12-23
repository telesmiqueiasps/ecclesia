from fastapi import APIRouter, Depends, Path
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import UsuarioAutenticado, obter_usuario_atual
from app.core.db import get_db
from app.schemas.lancamento import TotaisRelatorioResposta
from app.services import lancamento_service

router = APIRouter(prefix="/relatorios", tags=["relatorios"])


@router.get("/{ano}/totais", response_model=TotaisRelatorioResposta)
async def obter_totais_ano(
    ano: int = Path(..., ge=2000, le=2100),
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> TotaisRelatorioResposta:
    return await lancamento_service.calcular_totais(db=db, usuario=usuario, ano=ano)
