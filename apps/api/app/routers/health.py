from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.schemas.pastor import SaudeResposta

router = APIRouter(tags=["saude"])


@router.get("/health", response_model=SaudeResposta)
async def verificar_saude() -> SaudeResposta:
    return SaudeResposta(status="ok", servico="relatorio-pastoral-api")


@router.get("/health/db")
async def verificar_saude_banco(db: AsyncSession = Depends(get_db)) -> dict[str, str]:
    await db.execute(text("SELECT 1"))
    return {"status": "ok", "banco": "ok"}
