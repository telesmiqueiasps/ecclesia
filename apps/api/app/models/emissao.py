from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, Integer, UniqueConstraint, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, JSON_TYPE


class Emissao(Base):
    __tablename__ = "emissoes"
    __table_args__ = (UniqueConstraint("relatorio_id", "versao", name="uq_emissoes_relatorio_versao"),)

    id: Mapped[UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    relatorio_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("relatorios.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    versao: Mapped[int] = mapped_column(Integer, nullable=False)
    snapshot: Mapped[dict] = mapped_column(JSON_TYPE, nullable=False)
    emitido_em: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
