"""store ID3 disc and track numbers

Revision ID: 0009_track_positions
Revises: 0008_catalog_tags
Create Date: 2027-01-01

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0009_track_positions"
down_revision: str | None = "0008_catalog_tags"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("tracks", sa.Column("track_number", sa.Integer(), nullable=True))
    op.add_column("tracks", sa.Column("disc_number", sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column("tracks", "disc_number")
    op.drop_column("tracks", "track_number")
