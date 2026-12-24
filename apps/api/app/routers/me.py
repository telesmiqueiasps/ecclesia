from datetime import date
import json

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import UsuarioAutenticado, obter_usuario_atual
from app.core.config import Settings, get_settings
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


@router.get("/exportar")
async def exportar_meus_dados(
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> Response:
    dados = await pastor_service.exportar_dados_pastor(db, usuario)
    conteudo = json.dumps(dados, ensure_ascii=False, indent=2)
    hoje = date.today().isoformat()
    return Response(
        content=conteudo.encode("utf-8"),
        media_type="application/json; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="simpresb-backup-{hoje}.json"'},
    )


@router.delete("")
async def excluir_minha_conta(
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict:
    return await pastor_service.excluir_conta_pastor(db, usuario, settings)
