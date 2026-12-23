from datetime import date, datetime
from uuid import UUID, uuid4

from sqlalchemy import Date, DateTime, ForeignKey, String, Text, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class Anotacao(Base):
    __tablename__ = "anotacoes"

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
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
    secao: Mapped[str] = mapped_column(String(10), nullable=False)
    texto: Mapped[str] = mapped_column(Text, nullable=False)
    data: Mapped[date] = mapped_column(Date, nullable=False)
    criado_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
