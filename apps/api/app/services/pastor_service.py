from datetime import datetime, timezone

import httpx
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import UsuarioAutenticado
from app.core.config import Settings
from app.models.anotacao import Anotacao
from app.models.avaliacao import Avaliacao
from app.models.emissao import Emissao
from app.models.lancamento import Lancamento
from app.models.pastor import Pastor
from app.models.relatorio import Relatorio
from app.schemas.pastor import PastorAtualizacao


async def obter_ou_criar_pastor(db: AsyncSession, usuario: UsuarioAutenticado) -> Pastor:
    consulta = select(Pastor).where(Pastor.id == usuario.pastor_id)
    resultado = await db.execute(consulta)
    pastor = resultado.scalar_one_or_none()

    if pastor is not None:
        # Mantém o e-mail sincronizado com o provedor de autenticação
        if usuario.email and pastor.email != usuario.email:
            pastor.email = usuario.email
            await db.commit()
            await db.refresh(pastor)
        return pastor

    pastor = Pastor(
        id=usuario.pastor_id,
        nome=usuario.nome or "",
        email=usuario.email,
    )
    db.add(pastor)
    await db.commit()
    await db.refresh(pastor)
    return pastor


async def atualizar_pastor(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    dados: PastorAtualizacao,
) -> Pastor:
    pastor = await obter_ou_criar_pastor(db, usuario)

    campos_enviados = dados.model_fields_set
    if "nome" in campos_enviados and dados.nome is not None:
        pastor.nome = dados.nome.strip()
    if "data_nascimento" in campos_enviados:
        pastor.data_nascimento = dados.data_nascimento

    await db.commit()
    await db.refresh(pastor)
    return pastor


async def exportar_dados_pastor(db: AsyncSession, usuario: UsuarioAutenticado) -> dict:
    pastor = await obter_ou_criar_pastor(db, usuario)

    relatorios = list(
        (
            await db.execute(
                select(Relatorio)
                .where(Relatorio.pastor_id == usuario.pastor_id)
                .order_by(Relatorio.ano.desc())
            )
        )
        .scalars()
        .all()
    )
    relatorio_ids = [r.id for r in relatorios]
    ano_por_relatorio = {r.id: r.ano for r in relatorios}

    avaliacoes = []
    emissoes = []
    if relatorio_ids:
        avaliacoes = list(
            (
                await db.execute(
                    select(Avaliacao).where(Avaliacao.relatorio_id.in_(relatorio_ids))
                )
            )
            .scalars()
            .all()
        )
        emissoes = list(
            (
                await db.execute(
                    select(Emissao)
                    .where(Emissao.relatorio_id.in_(relatorio_ids))
                    .order_by(Emissao.versao.desc())
                )
            )
            .scalars()
            .all()
        )

    lancamentos = list(
        (
            await db.execute(
                select(Lancamento)
                .where(
                    Lancamento.pastor_id == usuario.pastor_id,
                    Lancamento.excluido_em.is_(None),
                )
                .order_by(Lancamento.data.desc())
            )
        )
        .scalars()
        .all()
    )

    anotacoes = list(
        (
            await db.execute(
                select(Anotacao)
                .where(Anotacao.pastor_id == usuario.pastor_id)
                .order_by(Anotacao.data.desc())
            )
        )
        .scalars()
        .all()
    )

    return {
        "sistema": "SIMPresb",
        "versao_formato": "1.0",
        "exportado_em": datetime.now(timezone.utc).isoformat(),
        "pastor": {
            "id": str(pastor.id),
            "nome": pastor.nome,
            "email": pastor.email,
            "data_nascimento": pastor.data_nascimento.isoformat() if pastor.data_nascimento else None,
            "criado_em": pastor.criado_em.isoformat() if pastor.criado_em else None,
        },
        "relatorios": [
            {
                "id": str(r.id),
                "ano": r.ano,
                "status": r.status,
                "identificacao": r.identificacao or {},
                "campo": r.campo or {},
                "ministerio_art37": r.ministerio_art37,
                "atuacao_conciliar": r.atuacao_conciliar,
                "outras_atividades": r.outras_atividades,
                "outras_atividades_resultado": r.outras_atividades_resultado,
                "outras_informacoes": r.outras_informacoes,
                "local": r.local,
                "data_assinatura": r.data_assinatura.isoformat() if r.data_assinatura else None,
                "atualizado_em": r.atualizado_em.isoformat() if r.atualizado_em else None,
            }
            for r in relatorios
        ],
        "avaliacoes": [
            {
                "ano": ano_por_relatorio.get(av.relatorio_id),
                "secao": av.secao,
                "p1": av.p1,
                "p2": av.p2,
                "p3_resultado": av.p3_resultado,
                "p4": av.p4,
                "p5": av.p5,
                "atualizado_em": av.atualizado_em.isoformat() if av.atualizado_em else None,
            }
            for av in avaliacoes
        ],
        "lancamentos": [
            {
                "id": str(l.id),
                "ano": ano_por_relatorio.get(l.relatorio_id),
                "categoria_codigo": l.categoria_codigo,
                "data": l.data.isoformat(),
                "quantidade": l.quantidade,
                "observacao": l.observacao,
                "criado_em": l.criado_em.isoformat() if l.criado_em else None,
            }
            for l in lancamentos
        ],
        "anotacoes": [
            {
                "id": str(a.id),
                "ano": ano_por_relatorio.get(a.relatorio_id),
                "secao": a.secao,
                "texto": a.texto,
                "data": a.data.isoformat(),
                "criado_em": a.criado_em.isoformat() if a.criado_em else None,
            }
            for a in anotacoes
        ],
        "emissoes": [
            {
                "id": str(e.id),
                "ano": ano_por_relatorio.get(e.relatorio_id),
                "versao": e.versao,
                "emitido_em": e.emitido_em.isoformat() if e.emitido_em else None,
                "snapshot": e.snapshot,
            }
            for e in emissoes
        ],
    }


async def excluir_conta_pastor(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    settings: Settings,
) -> dict:
    relatorio_ids = list(
        (
            await db.execute(
                select(Relatorio.id).where(Relatorio.pastor_id == usuario.pastor_id)
            )
        )
        .scalars()
        .all()
    )

    if relatorio_ids:
        await db.execute(delete(Emissao).where(Emissao.relatorio_id.in_(relatorio_ids)))
        await db.execute(delete(Avaliacao).where(Avaliacao.relatorio_id.in_(relatorio_ids)))

    await db.execute(delete(Anotacao).where(Anotacao.pastor_id == usuario.pastor_id))
    await db.execute(delete(Lancamento).where(Lancamento.pastor_id == usuario.pastor_id))
    await db.execute(delete(Relatorio).where(Relatorio.pastor_id == usuario.pastor_id))
    await db.execute(delete(Pastor).where(Pastor.id == usuario.pastor_id))
    await db.commit()

    auth_removido = False
    if settings.supabase_url and settings.supabase_service_role_key:
        url_admin = f"{settings.supabase_url.rstrip('/')}/auth/v1/admin/users/{usuario.pastor_id}"
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.delete(
                    url_admin,
                    headers={
                        "Authorization": f"Bearer {settings.supabase_service_role_key}",
                        "apikey": settings.supabase_service_role_key,
                    },
                )
                auth_removido = resp.status_code in (200, 204, 404)
        except Exception:
            auth_removido = False

    return {"excluido": True, "auth_removido": auth_removido}
