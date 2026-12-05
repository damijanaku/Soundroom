from collections.abc import Iterable

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Tag, Track
from .text import normalize_text


def attach_track_tags(db: Session, track: Track, names: Iterable[str]) -> None:
    existing_ids = {tag.id for tag in track.tags}
    for raw_name in names:
        name = raw_name.strip()[:100]
        normalized_name = normalize_text(name)
        if not normalized_name:
            continue

        tag = db.scalar(select(Tag).where(Tag.normalized_name == normalized_name))
        if tag is None:
            tag = Tag(name=name, normalized_name=normalized_name)
            db.add(tag)
            db.flush()
        if tag.id not in existing_ids:
            track.tags.append(tag)
            existing_ids.add(tag.id)
