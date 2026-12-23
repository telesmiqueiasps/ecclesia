from fastapi import APIRouter, Depends, Path, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import UsuarioAutenticado, obter_usuario_atual
from app.core.db import get_db
from app.schemas.emissao import EmissaoResumoResposta, FinalizacaoResposta, PendenciasResposta
from app.schemas.lancamento import TotaisRelatorioResposta
from app.schemas.relatorio import (
    AvaliacaoEntrada,
    AvaliacaoResposta,
    RelatorioAtualizacao,
    RelatorioCriarEntrada,
    RelatorioDetalheResposta,
    RelatorioResumoResposta,
)
from app.services import emissao_service, lancamento_service, pdf_service, relatorio_service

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


@router.get("/{ano}/pendencias", response_model=PendenciasResposta)
async def obter_pendencias(
    ano: int = Path(..., ge=2000, le=2100),
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> PendenciasResposta:
    return await emissao_service.calcular_pendencias(db=db, usuario=usuario, ano=ano)


@router.post("/{ano}/finalizar", response_model=FinalizacaoResposta)
async def finalizar_relatorio(
    ano: int = Path(..., ge=2000, le=2100),
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> FinalizacaoResposta:
    return await emissao_service.finalizar_relatorio(db=db, usuario=usuario, ano=ano)


@router.post("/{ano}/reabrir")
async def reabrir_relatorio(
    ano: int = Path(..., ge=2000, le=2100),
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await emissao_service.reabrir_relatorio(db=db, usuario=usuario, ano=ano)


@router.get("/{ano}/emissoes", response_model=list[EmissaoResumoResposta])
async def listar_emissoes(
    ano: int = Path(..., ge=2000, le=2100),
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> list[EmissaoResumoResposta]:
    return await emissao_service.listar_emissoes(db=db, usuario=usuario, ano=ano)


@router.get("/{ano}/pdf")
async def baixar_pdf_relatorio(
    ano: int = Path(..., ge=2000, le=2100),
    versao: int | None = Query(default=None, ge=1),
    inline: bool = Query(default=False),
    usuario: UsuarioAutenticado = Depends(obter_usuario_atual),
    db: AsyncSession = Depends(get_db),
) -> Response:
    snapshot, eh_rascunho = await emissao_service.obter_dados_para_pdf(
        db=db,
        usuario=usuario,
        ano=ano,
        versao=versao,
    )
    pdf_bytes = pdf_service.gerar_pdf_bytes(snapshot, eh_rascunho=eh_rascunho)
    sufixo = f"-v{versao}" if versao else ("-rascunho" if eh_rascunho else "")
    disposicao = "inline" if inline else "attachment"
    nome_arquivo = f"relatorio-pastoral-{ano}{sufixo}.pdf"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'{disposicao}; filename="{nome_arquivo}"'},
    )
