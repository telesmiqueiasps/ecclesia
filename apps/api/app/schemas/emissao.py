from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class PendenciaItem(BaseModel):
    secao: str
    campo: str
    mensagem: str
    rota: str


class PendenciasResposta(BaseModel):
    ano: int
    status: str
    total_pendencias: int
    itens: list[PendenciaItem]


class EmissaoResumoResposta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    relatorio_id: UUID
    versao: int
    emitido_em: datetime


class FinalizacaoResposta(BaseModel):
    ano: int
    status: str
    emissao: EmissaoResumoResposta
