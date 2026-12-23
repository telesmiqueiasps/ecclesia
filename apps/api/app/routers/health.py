from fastapi import APIRouter

from app.schemas.pastor import SaudeResposta

router = APIRouter(tags=["saude"])


@router.get("/health", response_model=SaudeResposta)
async def verificar_saude() -> SaudeResposta:
    return SaudeResposta(status="ok", servico="relatorio-pastoral-api")
