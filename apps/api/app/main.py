from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.errors import registrar_tratadores_erro
from app.routers import anotacoes, categorias, health, lancamentos, me, relatorios


def criar_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title="Relatório Pastoral API",
        version="0.1.0",
        docs_url="/docs",
        redoc_url="/redoc",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    registrar_tratadores_erro(app)

    # /health na raiz e em /api/v1/health para facilitar healthchecks do Render e da API
    app.include_router(health.router)
    app.include_router(health.router, prefix="/api/v1")
    app.include_router(me.router, prefix="/api/v1")
    app.include_router(categorias.router, prefix="/api/v1")
    app.include_router(lancamentos.router, prefix="/api/v1")
    app.include_router(relatorios.router, prefix="/api/v1")
    app.include_router(anotacoes.router, prefix="/api/v1")

    return app


app = criar_app()
