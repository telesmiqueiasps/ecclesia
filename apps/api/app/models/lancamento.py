from datetime import date, datetime
from uuid import UUID

from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, Integer, String, Text, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class Lancamento(Base):
    __tablename__ = "lancamentos"
    __table_args__ = (CheckConstraint("quantidade > 0", name="ck_lancamentos_quantidade_positiva"),)

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True)
    pastor_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("pastores.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    relatorio_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("relatorios.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    categoria_codigo: Mapped[str] = mapped_column(
        String(60),
        ForeignKey("categorias.codigo"),
        nullable=False,
        index=True,
    )
    data: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    quantidade: Mapped[int] = mapped_column(Integer, nullable=False)
    observacao: Mapped[str | None] = mapped_column(Text, nullable=True)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    atualizado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )
    excluido_em: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
