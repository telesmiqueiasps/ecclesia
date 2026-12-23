from collections.abc import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import get_settings


def criar_engine(database_url: str) -> AsyncEngine:
    connect_args: dict = {}
    # Session/Transaction Pooler do Supabase (PgBouncer) exige cache de statements desativado
    if database_url.startswith("postgresql+asyncpg://"):
        connect_args["statement_cache_size"] = 0

    return create_async_engine(
        database_url,
        pool_pre_ping=True,
        connect_args=connect_args,
    )


_engine: AsyncEngine | None = None
_session_factory: async_sessionmaker[AsyncSession] | None = None


def get_engine() -> AsyncEngine:
    global _engine
    if _engine is None:
        settings = get_settings()
        _engine = criar_engine(settings.database_url)
    return _engine


def get_session_factory() -> async_sessionmaker[AsyncSession]:
    global _session_factory
    if _session_factory is None:
        _session_factory = async_sessionmaker(
            bind=get_engine(),
            class_=AsyncSession,
            expire_on_commit=False,
        )
    return _session_factory


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    session_factory = get_session_factory()
    async with session_factory() as session:
        yield session
