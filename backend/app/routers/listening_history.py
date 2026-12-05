from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from ..db import get_db
from ..deps import AuthContext, get_current_auth, require_csrf
from ..models import ListeningHistory, Track
from ..schemas import (
    ListeningHistoryCreate,
    ListeningHistoryEntry,
    ListeningHistoryPage,
)

router = APIRouter(prefix="/api/listening-history", tags=["listening-history"])

PAGE_SIZE = 20


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def _entry(entry: ListeningHistory) -> ListeningHistoryEntry:
    track = entry.track
    return ListeningHistoryEntry(
        id=entry.id,
        track_id=entry.track_id,
        title=entry.track_title,
        artist_name=entry.artist_name,
        album_title=entry.album_title,
        duration_seconds=entry.duration_seconds,
        played_at=_as_utc(entry.played_at),
        is_available=bool(track is not None and track.is_available),
    )


def _load_entry(db: Session, entry_id: UUID) -> ListeningHistory | None:
    return db.scalar(
        select(ListeningHistory)
        .options(joinedload(ListeningHistory.track))
        .where(ListeningHistory.id == entry_id)
    )


def _existing_entry(db: Session, user_id: UUID, idempotency_key: str) -> ListeningHistory | None:
    return db.scalar(
        select(ListeningHistory)
        .options(joinedload(ListeningHistory.track))
        .where(
            ListeningHistory.user_id == user_id,
            ListeningHistory.idempotency_key == idempotency_key,
        )
    )


@router.get("", response_model=ListeningHistoryPage)
def list_history(
    page: int = Query(default=1, ge=1),
    ctx: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> ListeningHistoryPage:
    total = (
        db.scalar(
            select(func.count(ListeningHistory.id)).where(ListeningHistory.user_id == ctx.user.id)
        )
        or 0
    )
    entries = (
        db.scalars(
            select(ListeningHistory)
            .options(joinedload(ListeningHistory.track))
            .where(ListeningHistory.user_id == ctx.user.id)
            .order_by(
                ListeningHistory.played_at.desc(),
                ListeningHistory.id.desc(),
            )
            .offset((page - 1) * PAGE_SIZE)
            .limit(PAGE_SIZE)
        ).all()
        if total > 0
        else []
    )
    return ListeningHistoryPage(
        items=[_entry(entry) for entry in entries],
        page=page,
        page_size=PAGE_SIZE,
        total=total,
        total_pages=(total + PAGE_SIZE - 1) // PAGE_SIZE,
    )


@router.post(
    "",
    response_model=ListeningHistoryEntry,
    status_code=status.HTTP_201_CREATED,
)
def record_listening(
    payload: ListeningHistoryCreate,
    response: Response,
    ctx: AuthContext = Depends(require_csrf),
    db: Session = Depends(get_db),
) -> ListeningHistoryEntry:
    if payload.idempotency_key:
        existing = _existing_entry(db, ctx.user.id, payload.idempotency_key)
        if existing is not None:
            response.status_code = status.HTTP_200_OK
            return _entry(existing)

    track = db.scalar(
        select(Track)
        .options(joinedload(Track.artist), joinedload(Track.album))
        .where(Track.id == payload.track_id, Track.is_available.is_(True))
    )
    if track is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Track not found",
        )

    entry = ListeningHistory(
        user_id=ctx.user.id,
        track_id=track.id,
        track_title=track.title,
        artist_name=track.artist.name,
        album_title=track.album.title if track.album else None,
        duration_seconds=track.duration_seconds,
        idempotency_key=payload.idempotency_key,
        played_at=datetime.now(UTC),
    )
    db.add(entry)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if payload.idempotency_key:
            existing = _existing_entry(db, ctx.user.id, payload.idempotency_key)
            if existing is not None:
                response.status_code = status.HTTP_200_OK
                return _entry(existing)
        raise
    loaded = _load_entry(db, entry.id)
    if loaded is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="The listening event could not be stored",
        )
    return _entry(loaded)
