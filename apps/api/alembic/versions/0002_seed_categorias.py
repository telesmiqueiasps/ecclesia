"""Popula as 18 categorias iniciais (seção 5.5 do PLANO.md).

Revision ID: 0002_seed_categorias
Revises: 0001_estrutura_inicial
Create Date: 2026-12-23
"""
from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa

revision: str = "0002_seed_categorias"
down_revision: str | Sequence[str] | None = "0001_estrutura_inicial"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

CATEGORIAS_INICIAIS = [
    # Atos Pastorais
    ("santa_ceia", "atos", "Santas Ceias", 1),
    ("batismo_infantil", "atos", "Batismos Infantis", 2),
    ("bencao_nupcial", "atos", "Bênçãos Nupciais (com ou sem efeito civil)", 3),
    ("profissao_fe", "atos", "Profissões de Fé", 4),
    ("funeral", "atos", "Funerais", 5),
    ("profissao_fe_batismo", "atos", "Profissões de Fé & Batismos", 6),
    # Doutrinação
    ("pregacao", "doutrinacao", "Pregações", 1),
    ("evangelizacao", "doutrinacao", "Evangelização", 2),
    ("discipulado", "doutrinacao", "Discipulado", 3),
    ("artigo", "doutrinacao", "Artigos", 4),
    ("producao_online", "doutrinacao", "Produção Online", 5),
    ("outros", "doutrinacao", "Outros (quantidade + descrição)", 6),
    # Visitas
    ("lares", "visitas", "Lares", 1),
    ("aconselhamento", "visitas", "Aconselhamentos e Orientações", 2),
    ("reuniao_oracao", "visitas", "Reuniões de Oração", 3),
    ("capelania", "visitas", "Capelania (hospitais, escolas, etc.)", 4),
    ("ponto_pregacao", "visitas", "Pontos de Pregação, Congregações ou Campos Missionários", 5),
    ("departamento", "visitas", "Departamentos da Igreja", 6),
]


def upgrade() -> None:
    bind = op.get_bind()
    for codigo, grupo, rotulo, ordem in CATEGORIAS_INICIAIS:
        if bind.dialect.name == "postgresql":
            op.execute(
                sa.text(
                    """
                    INSERT INTO categorias (codigo, grupo, rotulo, ordem, ativa)
                    VALUES (:codigo, :grupo, :rotulo, :ordem, true)
                    ON CONFLICT (codigo) DO NOTHING
                    """
                ).bindparams(codigo=codigo, grupo=grupo, rotulo=rotulo, ordem=ordem)
            )
        else:
            op.execute(
                sa.text(
                    """
                    INSERT OR IGNORE INTO categorias (codigo, grupo, rotulo, ordem, ativa)
                    VALUES (:codigo, :grupo, :rotulo, :ordem, 1)
                    """
                ).bindparams(codigo=codigo, grupo=grupo, rotulo=rotulo, ordem=ordem)
            )


def downgrade() -> None:
    codigos = [c[0] for c in CATEGORIAS_INICIAIS]
    placeholders = ", ".join(f":c{i}" for i in range(len(codigos)))
    params = {f"c{i}": codigo for i, codigo in enumerate(codigos)}
    op.execute(sa.text(f"DELETE FROM categorias WHERE codigo IN ({placeholders})").bindparams(**params))
