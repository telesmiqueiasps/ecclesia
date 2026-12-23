from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

EscalaResultado = Literal["aquem", "razoaveis", "muito_bons"]
SecaoAvaliacao = Literal["A", "B", "C", "D"]
EstadoCivil = Literal["Casado", "Solteiro", "Viúvo", "Divorciado"]
DedicacaoMinisterio = Literal["Integral", "Parcial"]
FeriasTipo = Literal["Regular", "Parcial", "Não teve"]


class IdentificacaoDados(BaseModel):
    model_config = ConfigDict(extra="allow")

    # 5.1 Cabeçalho
    sinodo: str | None = None
    sinodo_sigla: str | None = None
    presbiterio: str | None = None
    presbiterio_sigla: str | None = None

    # 5.2 I. Identificação do Ministro
    nome: str | None = None
    aniversario: str | None = None
    email: str | None = None
    estado_civil: EstadoCivil | None = None
    conjuge: str | None = None
    filhos: list[str] = Field(default_factory=list)
    numero_dependentes: int | None = Field(default=None, ge=0, le=50)
    endereco: str | None = None
    bairro: str | None = None
    cidade: str | None = None
    uf: str | None = Field(default=None, max_length=2)
    cep: str | None = None
    dedicacao: DedicacaoMinisterio | None = None
    ferias: FeriasTipo | None = None
    aposentadoria_oficial: bool | None = None
    aposentadoria_privada: bool | None = None
    plano_saude: bool | None = None
    contribui_inss_congruas: bool | None = None
    contribui_previdencia_privada: bool | None = None
    congruas_piso_presbiterio: bool | None = None


class CampoTrabalhoDados(BaseModel):
    model_config = ConfigDict(extra="allow")

    igrejas: list[str] = Field(default_factory=list)
    congregacoes: list[str] = Field(default_factory=list)


class AvaliacaoEntrada(BaseModel):
    p1: str | None = None
    p2: str | None = None
    p3_resultado: EscalaResultado | None = None
    p4: str | None = None
    p5: str | None = None


class AvaliacaoResposta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    secao: SecaoAvaliacao
    p1: str | None = None
    p2: str | None = None
    p3_resultado: EscalaResultado | None = None
    p4: str | None = None
    p5: str | None = None
    respondidas: int = 0
    atualizado_em: datetime | None = None


class RelatorioCriarEntrada(BaseModel):
    ano: int = Field(ge=2000, le=2100)


class RelatorioAtualizacao(BaseModel):
    identificacao: IdentificacaoDados | None = None
    campo: CampoTrabalhoDados | None = None
    ministerio_art37: str | None = None
    atuacao_conciliar: str | None = None
    outras_atividades: str | None = None
    outras_atividades_resultado: EscalaResultado | None = None
    outras_informacoes: str | None = None
    local: str | None = Field(default=None, max_length=200)
    data_assinatura: date | None = None


class RelatorioResumoResposta(BaseModel):
    id: UUID
    ano: int
    status: str
    atualizado_em: datetime


class RelatorioDetalheResposta(BaseModel):
    id: UUID
    pastor_id: UUID
    ano: int
    status: str
    identificacao: dict
    campo: dict
    ministerio_art37: str | None = None
    atuacao_conciliar: str | None = None
    outras_atividades: str | None = None
    outras_atividades_resultado: EscalaResultado | None = None
    outras_informacoes: str | None = None
    local: str | None = None
    data_assinatura: date | None = None
    atualizado_em: datetime
    avaliacoes: dict[str, AvaliacaoResposta]


class AnotacaoCriarEntrada(BaseModel):
    ano: int = Field(ge=2000, le=2100)
    secao: str = Field(min_length=1, max_length=10)
    texto: str = Field(min_length=1, max_length=5000)
    data: date | None = None


class AnotacaoAtualizarEntrada(BaseModel):
    texto: str | None = Field(default=None, min_length=1, max_length=5000)
    data: date | None = None
    secao: str | None = Field(default=None, min_length=1, max_length=10)


class AnotacaoResposta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    pastor_id: UUID
    relatorio_id: UUID
    ano: int
    secao: str
    texto: str
    data: date
    criado_em: datetime
