from datetime import date, datetime
from uuid import UUID, uuid4

from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, JSON_TYPE


class Relatorio(Base):
    __tablename__ = "relatorios"
    __table_args__ = (UniqueConstraint("pastor_id", "ano", name="uq_relatorios_pastor_ano"),)

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    pastor_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("pastores.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    ano: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="rascunho")
    identificacao: Mapped[dict] = mapped_column(JSON_TYPE, nullable=False, default=dict)
    campo: Mapped[dict] = mapped_column(JSON_TYPE, nullable=False, default=dict)
    ministerio_art37: Mapped[str | None] = mapped_column(Text, nullable=True)
    atuacao_conciliar: Mapped[str | None] = mapped_column(Text, nullable=True)
    outras_atividades: Mapped[str | None] = mapped_column(Text, nullable=True)
    outras_atividades_resultado: Mapped[str | None] = mapped_column(String(20), nullable=True)
    outras_informacoes: Mapped[str | None] = mapped_column(Text, nullable=True)
    local: Mapped[str | None] = mapped_column(String(200), nullable=True)
    data_assinatura: Mapped[date | None] = mapped_column(Date, nullable=True)
    atualizado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )
