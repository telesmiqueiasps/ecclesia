from sqlalchemy import Boolean, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class Categoria(Base):
    __tablename__ = "categorias"

    codigo: Mapped[str] = mapped_column(String(60), primary_key=True)
    grupo: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    rotulo: Mapped[str] = mapped_column(String(160), nullable=False)
    ordem: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    ativa: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
