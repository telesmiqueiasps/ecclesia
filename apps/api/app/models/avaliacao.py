from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, String, Text, UniqueConstraint, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class Avaliacao(Base):
    __tablename__ = "avaliacoes"
    __table_args__ = (UniqueConstraint("relatorio_id", "secao", name="uq_avaliacoes_relatorio_secao"),)

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    relatorio_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("relatorios.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    secao: Mapped[str] = mapped_column(String(1), nullable=False)
    p1: Mapped[str | None] = mapped_column(Text, nullable=True)
    p2: Mapped[str | None] = mapped_column(Text, nullable=True)
    p3_resultado: Mapped[str | None] = mapped_column(String(20), nullable=True)
    p4: Mapped[str | None] = mapped_column(Text, nullable=True)
    p5: Mapped[str | None] = mapped_column(Text, nullable=True)
    atualizado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )
