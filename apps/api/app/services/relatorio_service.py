from copy import deepcopy
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import UsuarioAutenticado
from app.models.relatorio import Relatorio
from app.services import pastor_service


async def obter_ou_criar_relatorio(
    db: AsyncSession,
    usuario: UsuarioAutenticado,
    ano: int,
) -> Relatorio:
    await pastor_service.obter_ou_criar_pastor(db, usuario)

    consulta = select(Relatorio).where(
        Relatorio.pastor_id == usuario.pastor_id,
        Relatorio.ano == ano,
    )
    resultado = await db.execute(consulta)
    relatorio = resultado.scalar_one_or_none()
    if relatorio is not None:
        return relatorio

    # Novo ano herda identificação e campo do ano anterior mais recente, se existir
    consulta_anterior = (
        select(Relatorio)
        .where(Relatorio.pastor_id == usuario.pastor_id, Relatorio.ano < ano)
        .order_by(Relatorio.ano.desc())
        .limit(1)
    )
    res_anterior = await db.execute(consulta_anterior)
    anterior = res_anterior.scalar_one_or_none()

    identificacao = deepcopy(anterior.identificacao) if anterior and anterior.identificacao else {}
    campo = deepcopy(anterior.campo) if anterior and anterior.campo else {}

    relatorio = Relatorio(
        pastor_id=usuario.pastor_id,
        ano=ano,
        status="rascunho",
        identificacao=identificacao,
        campo=campo,
    )
    db.add(relatorio)
    await db.commit()
    await db.refresh(relatorio)
    return relatorio


async def buscar_relatorio_por_ano(
    db: AsyncSession,
    pastor_id: UUID,
    ano: int,
) -> Relatorio | None:
    consulta = select(Relatorio).where(
        Relatorio.pastor_id == pastor_id,
        Relatorio.ano == ano,
    )
    resultado = await db.execute(consulta)
    return resultado.scalar_one_or_none()
