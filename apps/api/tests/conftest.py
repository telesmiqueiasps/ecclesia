from collections.abc import AsyncGenerator
import json
import time
from typing import Any
from uuid import UUID

from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
import jwt
from jwt.algorithms import RSAAlgorithm
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.auth import VerificadorJWT, get_verificador_jwt
from app.core.config import Settings
from app.core.db import get_db
from app.main import criar_app
from app.models import Base


class SessaoAsyncTeste:
    """Adaptador fino sobre Session síncrona em SQLite memória para rodar pytest sem drivers extras."""

    def __init__(self, sessao: Session):
        self._sessao = sessao

    def add(self, instance: Any) -> None:
        self._sessao.add(instance)

    async def execute(self, statement: Any, *args: Any, **kwargs: Any) -> Any:
        return self._sessao.execute(statement, *args, **kwargs)

    async def scalar(self, statement: Any, *args: Any, **kwargs: Any) -> Any:
        return self._sessao.scalar(statement, *args, **kwargs)

    async def commit(self) -> None:
        self._sessao.commit()

    async def rollback(self) -> None:
        self._sessao.rollback()

    async def refresh(self, instance: Any) -> None:
        self._sessao.refresh(instance)

    async def delete(self, instance: Any) -> None:
        self._sessao.delete(instance)


@pytest.fixture(scope="session")
def par_chaves_rsa():
    chave_privada = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    chave_publica = chave_privada.public_key()
    jwk_publica = json.loads(RSAAlgorithm.to_jwk(chave_publica))
    jwk_publica["kid"] = "chave-teste-1"
    jwk_publica["use"] = "sig"
    jwk_publica["alg"] = "RS256"
    return {
        "privada": chave_privada,
        "publica": chave_publica,
        "kid": "chave-teste-1",
        "jwk": jwk_publica,
    }


def gerar_token_teste(
    par_chaves_rsa: dict,
    pastor_id: UUID,
    email: str,
    nome: str | None = None,
    exp_offset: int = 3600,
    aud: str = "authenticated",
) -> str:
    payload = {
        "sub": str(pastor_id),
        "email": email,
        "aud": aud,
        "exp": int(time.time()) + exp_offset,
        "iss": "https://teste.supabase.co/auth/v1",
        "user_metadata": {"nome": nome} if nome else {},
    }
    return jwt.encode(
        payload,
        par_chaves_rsa["privada"],
        algorithm="RS256",
        headers={"kid": par_chaves_rsa["kid"]},
    )


@pytest.fixture
def db_session():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)
    sessao = SessionLocal()
    try:
        yield SessaoAsyncTeste(sessao)
    finally:
        sessao.close()
        engine.dispose()


@pytest.fixture
def client(db_session: SessaoAsyncTeste, par_chaves_rsa: dict):
    app = criar_app()

    settings_teste = Settings(
        database_url="sqlite:///:memory:",
        supabase_url="https://teste.supabase.co",
        supabase_jwks_url="https://teste.supabase.co/auth/v1/.well-known/jwks.json",
    )
    verificador_teste = VerificadorJWT(settings_teste)
    verificador_teste._chaves_por_kid = {par_chaves_rsa["kid"]: par_chaves_rsa["publica"]}
    verificador_teste._expira_cache_em = time.monotonic() + 3600

    async def override_get_db() -> AsyncGenerator[SessaoAsyncTeste, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_verificador_jwt] = lambda: verificador_teste

    with TestClient(app) as test_client:
        yield test_client
