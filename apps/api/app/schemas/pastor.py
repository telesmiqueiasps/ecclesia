from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class PastorResposta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    nome: str
    email: str
    data_nascimento: date | None = None
    criado_em: datetime


class PastorAtualizacao(BaseModel):
    nome: str | None = Field(default=None, min_length=1, max_length=200)
    data_nascimento: date | None = None


class SaudeResposta(BaseModel):
    status: str
    servico: str
