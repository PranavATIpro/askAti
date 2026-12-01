"""runbook documentation sections and verification

Revision ID: 002_runbook_standard
Revises: 001_initial_schema
Create Date: 2026-11-25 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa

revision = '002_runbook_standard'
down_revision = '001_initial_schema'
branch_labels = None
depends_on = None

TEXT_COLUMNS = [
    'objective', 'prerequisites', 'verification_steps', 'safety_notes', 'rollback',
    'optional_notes', 'related_runbooks', 'source_reference',
]


def upgrade() -> None:
    for name in TEXT_COLUMNS:
        op.add_column('runbooks', sa.Column(name, sa.Text(), nullable=True))
    op.add_column('runbooks', sa.Column('is_verified', sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column('runbooks', sa.Column('verified_by', sa.String(length=120), nullable=True))
    op.add_column('runbooks', sa.Column('verified_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('runbooks', sa.Column('last_updated_by', sa.String(length=120), nullable=True))
    op.add_column('runbook_steps', sa.Column('expected_output', sa.Text(), nullable=True))
    op.add_column('runbook_steps', sa.Column('if_unexpected', sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column('runbook_steps', 'if_unexpected')
    op.drop_column('runbook_steps', 'expected_output')
    for name in ['last_updated_by', 'verified_at', 'verified_by', 'is_verified', *reversed(TEXT_COLUMNS)]:
        op.drop_column('runbooks', name)
