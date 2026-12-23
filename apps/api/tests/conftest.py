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
from app.models import Base, Categoria

CATEGORIAS_TESTE = [
    ("santa_ceia", "atos", "Santas Ceias", 1),
    ("batismo_infantil", "atos", "Batismos Infantis", 2),
    ("bencao_nupcial", "atos", "Bênçãos Nupciais (com ou sem efeito civil)", 3),
    ("profissao_fe", "atos", "Profissões de Fé", 4),
    ("funeral", "atos", "Funerais", 5),
    ("profissao_fe_batismo", "atos", "Profissões de Fé & Batismos", 6),
    ("pregacao", "doutrinacao", "Pregações", 1),
    ("evangelizacao", "doutrinacao", "Evangelização", 2),
    ("discipulado", "doutrinacao", "Discipulado", 3),
    ("artigo", "doutrinacao", "Artigos", 4),
    ("producao_online", "doutrinacao", "Produção Online", 5),
    ("outros", "doutrinacao", "Outros (quantidade + descrição)", 6),
    ("lares", "visitas", "Lares", 1),
    ("aconselhamento", "visitas", "Aconselhamentos e Orientações", 2),
    ("reuniao_oracao", "visitas", "Reuniões de Oração", 3),
    ("capelania", "visitas", "Capelania (hospitais, escolas, etc.)", 4),
    ("ponto_pregacao", "visitas", "Pontos de Pregação, Congregações ou Campos Missionários", 5),
    ("departamento", "visitas", "Departamentos da Igreja", 6),
]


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
    for codigo, grupo, rotulo, ordem in CATEGORIAS_TESTE:
        sessao.add(Categoria(codigo=codigo, grupo=grupo, rotulo=rotulo, ordem=ordem, ativa=True))
    sessao.commit()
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
