"""favorites and listening history

Revision ID: 0007_favorites_history
Revises: 0006_radio_llm
Create Date: 2026-12-05

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0007_favorites_history"
down_revision: str | None = "0006_radio_llm"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "user_favorites",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("track_id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["track_id"], ["tracks.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "user_id",
            "track_id",
            name="uq_user_favorites_user_track",
        ),
    )
    op.create_index(
        "ix_user_favorites_user_id",
        "user_favorites",
        ["user_id"],
        unique=False,
    )
    op.create_index(
        "ix_user_favorites_track_id",
        "user_favorites",
        ["track_id"],
        unique=False,
    )

    op.create_table(
        "listening_history",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("track_id", sa.Uuid(), nullable=True),
        sa.Column("track_title", sa.String(length=300), nullable=False),
        sa.Column("artist_name", sa.String(length=200), nullable=False),
        sa.Column("album_title", sa.String(length=300), nullable=True),
        sa.Column("duration_seconds", sa.Integer(), nullable=True),
        sa.Column("idempotency_key", sa.String(length=100), nullable=True),
        sa.Column(
            "played_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["track_id"], ["tracks.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "user_id",
            "idempotency_key",
            name="uq_listening_history_user_idempotency",
        ),
    )
    op.create_index(
        "ix_listening_history_user_id",
        "listening_history",
        ["user_id"],
        unique=False,
    )
    op.create_index(
        "ix_listening_history_track_id",
        "listening_history",
        ["track_id"],
        unique=False,
    )
    op.create_index(
        "ix_listening_history_played_at",
        "listening_history",
        ["played_at"],
        unique=False,
    )
    op.create_index(
        "ix_listening_history_user_played_at",
        "listening_history",
        ["user_id", "played_at"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        "ix_listening_history_user_played_at",
        table_name="listening_history",
    )
    op.drop_index(
        "ix_listening_history_played_at",
        table_name="listening_history",
    )
    op.drop_index(
        "ix_listening_history_track_id",
        table_name="listening_history",
    )
    op.drop_index(
        "ix_listening_history_user_id",
        table_name="listening_history",
    )
    op.drop_table("listening_history")
    op.drop_index("ix_user_favorites_track_id", table_name="user_favorites")
    op.drop_index("ix_user_favorites_user_id", table_name="user_favorites")
    op.drop_table("user_favorites")
