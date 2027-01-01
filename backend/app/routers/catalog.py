from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from ..db import get_db
from ..deps import AuthContext, get_current_auth
from ..models import Album, Artist, Tag, Track, track_tags
from ..schemas import (
    AlbumDetail,
    AlbumFilterOption,
    AlbumSummary,
    ArtistDetail,
    ArtistSummary,
    CatalogFilterOptions,
    TagOption,
    TrackOut,
    TrackPage,
)
from ..user_tracks import favorite_track_ids

router = APIRouter(tags=["catalog"])

PAGE_SIZE = 20


def _track_page(
    db: Session,
    user_id: UUID,
    tracks: list[Track],
    total: int,
    page: int,
) -> TrackPage:
    favorites = favorite_track_ids(db, user_id, [track.id for track in tracks])
    return TrackPage(
        items=[
            TrackOut(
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
                is_favorite=track.id in favorites,
                tags=[tag.name for tag in track.tags],
                created_at=track.created_at,
            )
            for track in tracks
        ],
        page=page,
        page_size=PAGE_SIZE,
        total=total,
        total_pages=(total + PAGE_SIZE - 1) // PAGE_SIZE,
    )


@router.get("/api/catalog/filters", response_model=CatalogFilterOptions)
def get_catalog_filters(
    _: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> CatalogFilterOptions:
    artists = db.scalars(
        select(Artist)
        .join(Track, Track.artist_id == Artist.id)
        .where(Track.is_available.is_(True))
        .distinct()
        .order_by(Artist.normalized_name, Artist.id)
    ).all()
    albums = db.execute(
        select(
            Album,
            Artist.name,
            func.count(func.distinct(Track.id)),
        )
        .join(Artist, Album.artist_id == Artist.id)
        .join(Track, Track.album_id == Album.id)
        .where(Track.is_available.is_(True))
        .group_by(Album.id, Artist.name)
        .order_by(Artist.name, Album.title, Album.id)
    ).all()
    years = db.scalars(
        select(Album.release_year)
        .join(Track, Track.album_id == Album.id)
        .where(
            Track.is_available.is_(True),
            Album.release_year.is_not(None),
        )
        .distinct()
        .order_by(Album.release_year.desc())
    ).all()
    tags = db.scalars(
        select(Tag)
        .join(track_tags, track_tags.c.tag_id == Tag.id)
        .join(Track, Track.id == track_tags.c.track_id)
        .where(Track.is_available.is_(True))
        .distinct()
        .order_by(Tag.normalized_name, Tag.id)
    ).all()
    return CatalogFilterOptions(
        artists=[ArtistSummary(id=artist.id, name=artist.name) for artist in artists],
        albums=[
            AlbumFilterOption(
                id=album.id,
                title=album.title,
                release_year=album.release_year,
                track_count=int(track_count),
                artist_id=album.artist_id,
                artist_name=artist_name,
            )
            for album, artist_name, track_count in albums
        ],
        years=[year for year in years if year is not None],
        tags=[TagOption(id=tag.id, name=tag.name) for tag in tags],
    )


@router.get("/api/artists/{artist_id}", response_model=ArtistDetail)
def get_artist(
    artist_id: UUID,
    page: int = Query(default=1, ge=1),
    ctx: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> ArtistDetail:
    artist = db.get(Artist, artist_id)
    if artist is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Artist not found",
        )

    album_rows = db.execute(
        select(Album, func.count(Track.id))
        .outerjoin(Track, Track.album_id == Album.id)
        .where(Album.artist_id == artist.id)
        .group_by(Album.id)
        .order_by(Album.title, Album.id)
    ).all()
    total = db.scalar(select(func.count(Track.id)).where(Track.artist_id == artist.id)) or 0
    tracks = db.scalars(
        select(Track)
        .options(joinedload(Track.artist), joinedload(Track.album))
        .where(Track.artist_id == artist.id)
        .order_by(
            Track.disc_number.is_(None),
            Track.disc_number,
            Track.track_number.is_(None),
            Track.track_number,
            Track.normalized_title,
            Track.id,
        )
        .offset((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
    ).all()
    return ArtistDetail(
        id=artist.id,
        name=artist.name,
        albums=[
            AlbumSummary(
                id=album.id,
                title=album.title,
                release_year=album.release_year,
                track_count=int(track_count),
            )
            for album, track_count in album_rows
        ],
        tracks=_track_page(db, ctx.user.id, tracks, total, page),
    )


@router.get("/api/albums/{album_id}", response_model=AlbumDetail)
def get_album(
    album_id: UUID,
    page: int = Query(default=1, ge=1),
    ctx: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> AlbumDetail:
    album = db.scalar(select(Album).options(joinedload(Album.artist)).where(Album.id == album_id))
    if album is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Album not found",
        )

    total = db.scalar(select(func.count(Track.id)).where(Track.album_id == album.id)) or 0
    tracks = db.scalars(
        select(Track)
        .options(joinedload(Track.artist), joinedload(Track.album))
        .where(Track.album_id == album.id)
        .order_by(
            Track.disc_number.is_(None),
            Track.disc_number,
            Track.track_number.is_(None),
            Track.track_number,
            Track.normalized_title,
            Track.id,
        )
        .offset((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
    ).all()
    return AlbumDetail(
        id=album.id,
        title=album.title,
        release_year=album.release_year,
        artist=ArtistSummary(id=album.artist.id, name=album.artist.name),
        tracks=_track_page(db, ctx.user.id, tracks, total, page),
    )
