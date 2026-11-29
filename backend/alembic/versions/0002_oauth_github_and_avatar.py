"""Add github_id and avatar_url to users and remove demo user artifacts.

Revision ID: 0002_oauth_github_and_avatar
Revises: 0001_initial_four_pillars
Create Date: 2026-11-29
"""

from alembic import op
import sqlalchemy as sa

revision = "0002_oauth_github_and_avatar"
down_revision = "0001_initial_four_pillars"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("DELETE FROM users WHERE email = 'studio@gitconsistent.local'")
    op.add_column("users", sa.Column("github_id", sa.String(255), nullable=True))
    op.add_column("users", sa.Column("avatar_url", sa.String(500), nullable=True))
    op.create_unique_constraint("uq_users_github_id", "users", ["github_id"])
    op.drop_column("users", "is_demo")


def downgrade() -> None:
    op.add_column(
        "users",
        sa.Column("is_demo", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )
    op.drop_constraint("uq_users_github_id", "users", type_="unique")
    op.drop_column("users", "avatar_url")
    op.drop_column("users", "github_id")
