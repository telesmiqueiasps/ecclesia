from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class CategoriaResposta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    codigo: str
    grupo: str
    rotulo: str
    ordem: int
    ativa: bool


class LancamentoEntrada(BaseModel):
    categoria_codigo: str = Field(min_length=1, max_length=60)
    data: date
    quantidade: int = Field(gt=0, le=100000)
    observacao: str | None = Field(default=None, max_length=1000)


class LancamentoResposta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    pastor_id: UUID
    relatorio_id: UUID
    ano: int
    categoria_codigo: str
    categoria_rotulo: str
    grupo: str
    data: date
    quantidade: int
    observacao: str | None = None
    criado_em: datetime
    atualizado_em: datetime


class TotalCategoriaResposta(BaseModel):
    codigo: str
    grupo: str
    rotulo: str
    ordem: int
    total: int


class TotaisRelatorioResposta(BaseModel):
    ano: int
    total_geral: int
    totais_por_grupo: dict[str, int]
    categorias: list[TotalCategoriaResposta]
