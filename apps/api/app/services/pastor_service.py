from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import UsuarioAutenticado
from app.models.pastor import Pastor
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
