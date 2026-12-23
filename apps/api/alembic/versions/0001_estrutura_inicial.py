"""Estrutura inicial das tabelas e RLS.

Revision ID: 0001_estrutura_inicial
Revises:
Create Date: 2026-12-23
"""
from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0001_estrutura_inicial"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TABELAS_COM_RLS = (
    "pastores",
    "relatorios",
    "categorias",
    "lancamentos",
    "avaliacoes",
    "anotacoes",
    "emissoes",
)


def upgrade() -> None:
    jsonb_type = sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql")

    op.create_table(
        "pastores",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("nome", sa.String(length=200), nullable=False, server_default=""),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("data_nascimento", sa.Date(), nullable=True),
        sa.Column("criado_em", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )

    op.create_table(
        "relatorios",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("pastor_id", sa.Uuid(as_uuid=True), sa.ForeignKey("pastores.id", ondelete="CASCADE"), nullable=False),
        sa.Column("ano", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="rascunho"),
        sa.Column("identificacao", jsonb_type, nullable=False, server_default=sa.text("'{}'")),
        sa.Column("campo", jsonb_type, nullable=False, server_default=sa.text("'{}'")),
        sa.Column("ministerio_art37", sa.Text(), nullable=True),
        sa.Column("atuacao_conciliar", sa.Text(), nullable=True),
        sa.Column("outras_atividades", sa.Text(), nullable=True),
        sa.Column("outras_atividades_resultado", sa.String(length=20), nullable=True),
        sa.Column("outras_informacoes", sa.Text(), nullable=True),
        sa.Column("local", sa.String(length=200), nullable=True),
        sa.Column("data_assinatura", sa.Date(), nullable=True),
        sa.Column("atualizado_em", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("pastor_id", "ano", name="uq_relatorios_pastor_ano"),
    )
    op.create_index("ix_relatorios_pastor_id", "relatorios", ["pastor_id"])

    op.create_table(
        "categorias",
        sa.Column("codigo", sa.String(length=60), primary_key=True),
        sa.Column("grupo", sa.String(length=30), nullable=False),
        sa.Column("rotulo", sa.String(length=160), nullable=False),
        sa.Column("ordem", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("ativa", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.create_index("ix_categorias_grupo", "categorias", ["grupo"])

    op.create_table(
        "lancamentos",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("pastor_id", sa.Uuid(as_uuid=True), sa.ForeignKey("pastores.id", ondelete="CASCADE"), nullable=False),
        sa.Column("relatorio_id", sa.Uuid(as_uuid=True), sa.ForeignKey("relatorios.id", ondelete="CASCADE"), nullable=False),
        sa.Column("categoria_codigo", sa.String(length=60), sa.ForeignKey("categorias.codigo"), nullable=False),
        sa.Column("data", sa.Date(), nullable=False),
        sa.Column("quantidade", sa.Integer(), nullable=False),
        sa.Column("observacao", sa.Text(), nullable=True),
        sa.Column("criado_em", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("atualizado_em", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("excluido_em", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("quantidade > 0", name="ck_lancamentos_quantidade_positiva"),
    )
    op.create_index("ix_lancamentos_pastor_id", "lancamentos", ["pastor_id"])
    op.create_index("ix_lancamentos_relatorio_id", "lancamentos", ["relatorio_id"])
    op.create_index("ix_lancamentos_categoria_codigo", "lancamentos", ["categoria_codigo"])
    op.create_index("ix_lancamentos_data", "lancamentos", ["data"])

    op.create_table(
        "avaliacoes",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("relatorio_id", sa.Uuid(as_uuid=True), sa.ForeignKey("relatorios.id", ondelete="CASCADE"), nullable=False),
        sa.Column("secao", sa.String(length=1), nullable=False),
        sa.Column("p1", sa.Text(), nullable=True),
        sa.Column("p2", sa.Text(), nullable=True),
        sa.Column("p3_resultado", sa.String(length=20), nullable=True),
        sa.Column("p4", sa.Text(), nullable=True),
        sa.Column("p5", sa.Text(), nullable=True),
        sa.Column("atualizado_em", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("relatorio_id", "secao", name="uq_avaliacoes_relatorio_secao"),
    )
    op.create_index("ix_avaliacoes_relatorio_id", "avaliacoes", ["relatorio_id"])

    op.create_table(
        "anotacoes",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("pastor_id", sa.Uuid(as_uuid=True), sa.ForeignKey("pastores.id", ondelete="CASCADE"), nullable=False),
        sa.Column("relatorio_id", sa.Uuid(as_uuid=True), sa.ForeignKey("relatorios.id", ondelete="CASCADE"), nullable=False),
        sa.Column("secao", sa.String(length=10), nullable=False),
        sa.Column("texto", sa.Text(), nullable=False),
        sa.Column("data", sa.Date(), nullable=False),
        sa.Column("criado_em", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_anotacoes_pastor_id", "anotacoes", ["pastor_id"])
    op.create_index("ix_anotacoes_relatorio_id", "anotacoes", ["relatorio_id"])

    op.create_table(
        "emissoes",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("relatorio_id", sa.Uuid(as_uuid=True), sa.ForeignKey("relatorios.id", ondelete="CASCADE"), nullable=False),
        sa.Column("versao", sa.Integer(), nullable=False),
        sa.Column("snapshot", jsonb_type, nullable=False),
        sa.Column("emitido_em", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("relatorio_id", "versao", name="uq_emissoes_relatorio_versao"),
    )
    op.create_index("ix_emissoes_relatorio_id", "emissoes", ["relatorio_id"])

    # Bloqueia acesso direto via chave anon do Supabase (nenhuma política pública criada)
    if op.get_bind().dialect.name == "postgresql":
        for tabela in TABELAS_COM_RLS:
            op.execute(f"ALTER TABLE {tabela} ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_index("ix_emissoes_relatorio_id", table_name="emissoes")
    op.drop_table("emissoes")

    op.drop_index("ix_anotacoes_relatorio_id", table_name="anotacoes")
    op.drop_index("ix_anotacoes_pastor_id", table_name="anotacoes")
    op.drop_table("anotacoes")

    op.drop_index("ix_avaliacoes_relatorio_id", table_name="avaliacoes")
    op.drop_table("avaliacoes")

    op.drop_index("ix_lancamentos_data", table_name="lancamentos")
    op.drop_index("ix_lancamentos_categoria_codigo", table_name="lancamentos")
    op.drop_index("ix_lancamentos_relatorio_id", table_name="lancamentos")
    op.drop_index("ix_lancamentos_pastor_id", table_name="lancamentos")
    op.drop_table("lancamentos")

    op.drop_index("ix_categorias_grupo", table_name="categorias")
    op.drop_table("categorias")

    op.drop_index("ix_relatorios_pastor_id", table_name="relatorios")
    op.drop_table("relatorios")

    op.drop_table("pastores")
