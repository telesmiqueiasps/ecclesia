from dataclasses import dataclass
import time
from typing import Any
from uuid import UUID

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import httpx
import jwt
from jwt.algorithms import ECAlgorithm, RSAAlgorithm

from app.core.config import Settings, get_settings
from app.core.errors import NaoAutorizadoError

_bearer = HTTPBearer(auto_error=False)
_ALGORITMOS_PERMITIDOS = ("RS256", "ES256")


@dataclass(frozen=True)
class UsuarioAutenticado:
    pastor_id: UUID
    email: str
    nome: str | None = None


class VerificadorJWT:
    def __init__(self, settings: Settings):
        self._settings = settings
        self._chaves_por_kid: dict[str, Any] = {}
        self._expira_cache_em: float = 0.0

    async def _carregar_jwks(self, forcar: bool = False) -> dict[str, Any]:
        agora = time.monotonic()
        if not forcar and self._chaves_por_kid and agora < self._expira_cache_em:
            return self._chaves_por_kid

        jwks_url = self._settings.jwks_url_efetiva
        if not jwks_url:
            raise NaoAutorizadoError("Autenticação não configurada no servidor.")

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resposta = await client.get(jwks_url)
                resposta.raise_for_status()
                dados = resposta.json()
        except Exception as exc:
            raise NaoAutorizadoError("Não foi possível validar as credenciais.") from exc

        chaves: dict[str, Any] = {}
        for jwk in dados.get("keys", []):
            kid = jwk.get("kid")
            kty = jwk.get("kty")
            if not kid:
                continue
            if kty == "RSA":
                chaves[kid] = RSAAlgorithm.from_jwk(jwk)
            elif kty == "EC":
                chaves[kid] = ECAlgorithm.from_jwk(jwk)

        if not chaves:
            raise NaoAutorizadoError("Nenhuma chave pública disponível para validação.")

        self._chaves_por_kid = chaves
        self._expira_cache_em = agora + self._settings.jwks_cache_ttl_segundos
        return self._chaves_por_kid

    async def verificar(self, token: str) -> UsuarioAutenticado:
        try:
            cabecalho = jwt.get_unverified_header(token)
        except jwt.PyJWTError as exc:
            raise NaoAutorizadoError("Token inválido.") from exc

        alg = cabecalho.get("alg")
        kid = cabecalho.get("kid")
        if alg not in _ALGORITMOS_PERMITIDOS or not kid:
            raise NaoAutorizadoError("Algoritmo ou identificador de chave não suportado.")

        chaves = await self._carregar_jwks(forcar=False)
        chave = chaves.get(kid)
        if chave is None:
            chaves = await self._carregar_jwks(forcar=True)
            chave = chaves.get(kid)
        if chave is None:
            raise NaoAutorizadoError("Chave de assinatura não reconhecida.")

        opcoes = {"verify_aud": True, "verify_exp": True, "require": ["sub", "exp", "aud"]}
        kwargs: dict[str, Any] = {
            "key": chave,
            "algorithms": [alg],
            "audience": "authenticated",
            "options": opcoes,
        }
        if self._settings.jwt_issuer:
            kwargs["issuer"] = self._settings.jwt_issuer

        try:
            payload = jwt.decode(token, **kwargs)
        except jwt.ExpiredSignatureError as exc:
            raise NaoAutorizadoError("Sessão expirada. Faça login novamente.") from exc
        except jwt.PyJWTError as exc:
            raise NaoAutorizadoError("Token inválido.") from exc

        try:
            pastor_id = UUID(str(payload["sub"]))
        except (ValueError, KeyError) as exc:
            raise NaoAutorizadoError("Identificador do usuário inválido no token.") from exc

        email = str(payload.get("email") or "").strip()
        user_metadata = payload.get("user_metadata") or {}
        nome = user_metadata.get("nome") or user_metadata.get("full_name") or user_metadata.get("name")

        return UsuarioAutenticado(
            pastor_id=pastor_id,
            email=email,
            nome=str(nome).strip() if nome else None,
        )


_verificador_padrao: VerificadorJWT | None = None


def get_verificador_jwt() -> VerificadorJWT:
    global _verificador_padrao
    if _verificador_padrao is None:
        _verificador_padrao = VerificadorJWT(get_settings())
    return _verificador_padrao


async def obter_usuario_atual(
    credenciais: HTTPAuthorizationCredentials | None = Depends(_bearer),
    verificador: VerificadorJWT = Depends(get_verificador_jwt),
) -> UsuarioAutenticado:
    if credenciais is None or credenciais.scheme.lower() != "bearer":
        raise NaoAutorizadoError("Token de autenticação ausente.")
    return await verificador.verificar(credenciais.credentials)
