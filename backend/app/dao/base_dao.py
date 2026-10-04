from typing import Generic, TypeVar
import uuid

from sqlalchemy.orm import Session

from app.db import Base

ModelT = TypeVar("ModelT", bound=Base)


class BaseDAO(Generic[ModelT]):
    """Shared CRUD helpers. Each DAO works inside the caller's session/transaction."""

    model: type[ModelT]

    def __init__(self, session: Session):
        self.session = session

    def get(self, id_: uuid.UUID) -> ModelT | None:
        return self.session.get(self.model, id_)

    def add(self, obj: ModelT) -> ModelT:
        self.session.add(obj)
        self.session.flush()
        return obj
