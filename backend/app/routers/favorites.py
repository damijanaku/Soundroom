from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from ..db import get_db
from ..deps import AuthContext, get_current_auth, require_csrf
from ..models import Favorite, Track
from ..schemas import FavoriteState, TrackOut

router = APIRouter(tags=["favorites"])


def _track_out(track: Track) -> TrackOut:
    return TrackOut(
        id=track.id,
        artist_id=track.artist_id,
        album_id=track.album_id,
        title=track.title,
        artist_name=track.artist.name,
        album_title=track.album.title if track.album else None,
        release_year=track.album.release_year if track.album else None,
        track_number=track.track_number,
        disc_number=track.disc_number,
        duration_seconds=track.duration_seconds,
        mime_type=track.mime_type,
        source_type=track.source_type,
        is_available=track.is_available,
        is_favorite=True,
        tags=[tag.name for tag in track.tags],
        created_at=track.created_at,
    )


def _available_track(db: Session, track_id: UUID) -> Track:
    track = db.scalar(
        select(Track)
        .options(joinedload(Track.artist), joinedload(Track.album))
        .where(Track.id == track_id, Track.is_available.is_(True))
    )
    if track is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Track not found",
        )
    return track


def _favorite(db: Session, user_id: UUID, track_id: UUID) -> Favorite | None:
    return db.scalar(
        select(Favorite).where(
            Favorite.user_id == user_id,
            Favorite.track_id == track_id,
        )
    )


@router.get("/api/favorites", response_model=list[TrackOut])
def list_favorites(
    ctx: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> list[TrackOut]:
    tracks = db.scalars(
        select(Track)
        .join(Favorite, Favorite.track_id == Track.id)
        .options(joinedload(Track.artist), joinedload(Track.album))
        .where(
            Favorite.user_id == ctx.user.id,
            Track.is_available.is_(True),
        )
        .order_by(
            Favorite.created_at.desc(),
            Track.normalized_title.asc(),
            Track.id.asc(),
        )
    ).all()
    return [_track_out(track) for track in tracks]


@router.put("/api/tracks/{track_id}/favorite", response_model=FavoriteState)
def add_favorite(
    track_id: UUID,
    ctx: AuthContext = Depends(require_csrf),
    db: Session = Depends(get_db),
) -> FavoriteState:
    track = _available_track(db, track_id)
    if _favorite(db, ctx.user.id, track.id) is None:
        db.add(Favorite(user_id=ctx.user.id, track_id=track.id))
        try:
            db.commit()
        except IntegrityError:
            # A concurrent request already created the same favorite.
            db.rollback()
    return FavoriteState(track_id=track.id, is_favorite=True)


@router.delete("/api/tracks/{track_id}/favorite", response_model=FavoriteState)
def remove_favorite(
    track_id: UUID,
    ctx: AuthContext = Depends(require_csrf),
    db: Session = Depends(get_db),
) -> FavoriteState:
    track = db.get(Track, track_id)
    if track is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Track not found",
        )
    favorite = _favorite(db, ctx.user.id, track.id)
    if favorite is not None:
        db.delete(favorite)
        db.commit()
    return FavoriteState(track_id=track.id, is_favorite=False)
