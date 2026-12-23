from fastapi import APIRouter, Depends, Path, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import UsuarioAutenticado, obter_usuario_atual
from app.core.db import get_db
from app.schemas.lancamento import TotaisRelatorioResposta
from app.schemas.relatorio import (
    AvaliacaoEntrada,
    AvaliacaoResposta,
    RelatorioAtualizacao,
    RelatorioCriarEntrada,
    RelatorioDetalheResposta,
    RelatorioResumoResposta,
)
from app.services import lancamento_service, relatorio_service

router = APIRouter(prefix="/relatorios", tags=["relatorios"])


@router.get("", response_model=list[RelatorioResumoResposta])
async def listar_relatorios(
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> list[RelatorioResumoResposta]:
    return await relatorio_service.listar_relatorios(db=db, usuario=usuario)


@router.post("", response_model=RelatorioDetalheResposta, status_code=status.HTTP_201_CREATED)
async def criar_relatorio(
    dados: RelatorioCriarEntrada,
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> RelatorioDetalheResposta:
    return await relatorio_service.obter_relatorio_detalhado(db=db, usuario=usuario, ano=dados.ano)


@router.get("/{ano}", response_model=RelatorioDetalheResposta)
async def obter_relatorio(
    ano: int = Path(..., ge=2000, le=2100),
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> RelatorioDetalheResposta:
    return await relatorio_service.obter_relatorio_detalhado(db=db, usuario=usuario, ano=ano)


@router.patch("/{ano}", response_model=RelatorioDetalheResposta)
async def atualizar_relatorio(
    dados: RelatorioAtualizacao,
    ano: int = Path(..., ge=2000, le=2100),
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> RelatorioDetalheResposta:
    return await relatorio_service.atualizar_relatorio(db=db, usuario=usuario, ano=ano, dados=dados)


@router.put("/{ano}/avaliacoes/{secao}", response_model=AvaliacaoResposta)
async def salvar_avaliacao(
    dados: AvaliacaoEntrada,
    ano: int = Path(..., ge=2000, le=2100),
    secao: str = Path(..., min_length=1, max_length=1),
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> AvaliacaoResposta:
    return await relatorio_service.salvar_avaliacao(
        db=db,
        usuario=usuario,
        ano=ano,
        secao=secao,
        dados=dados,
    )


@router.get("/{ano}/totais", response_model=TotaisRelatorioResposta)
async def obter_totais_ano(
    ano: int = Path(..., ge=2000, le=2100),
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> TotaisRelatorioResposta:
    return await lancamento_service.calcular_totais(db=db, usuario=usuario, ano=ano)
