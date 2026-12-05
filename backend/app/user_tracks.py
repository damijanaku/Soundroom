from __future__ import annotations

from collections.abc import Iterable
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Favorite


def favorite_track_ids(
    db: Session,
    user_id: UUID,
    track_ids: Iterable[UUID] | None = None,
) -> set[UUID]:
    statement = select(Favorite.track_id).where(Favorite.user_id == user_id)
    if track_ids is not None:
        ids = list(track_ids)
        if not ids:
            return set()
        statement = statement.where(Favorite.track_id.in_(ids))
    return set(db.scalars(statement).all())
