"""catalog tags from MP3 genre metadata

Revision ID: 0008_catalog_tags
Revises: 0007_favorites_history
Create Date: 2026-12-05

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0008_catalog_tags"
down_revision: str | None = "0007_favorites_history"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "tags",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("normalized_name", sa.String(length=100), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("normalized_name", name="uq_tags_normalized_name"),
    )
    op.create_table(
        "track_tags",
        sa.Column("track_id", sa.Uuid(), nullable=False),
        sa.Column("tag_id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(["tag_id"], ["tags.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["track_id"], ["tracks.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("track_id", "tag_id"),
    )
    op.create_index(
        "ix_track_tags_tag_id",
        "track_tags",
        ["tag_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_track_tags_tag_id", table_name="track_tags")
    op.drop_table("track_tags")
    op.drop_table("tags")
