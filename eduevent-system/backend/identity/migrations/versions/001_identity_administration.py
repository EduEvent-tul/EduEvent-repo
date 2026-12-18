
from pathlib import Path
from alembic import op

revision = "001_identity_admin"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    sql_file = (
        Path(__file__).resolve().parents[1]
        / "001_identity_administration.sql"
    )

    sql = sql_file.read_text(encoding="utf-8-sig").strip()

    if not sql:
        raise RuntimeError("Migration SQL file is empty")

    op.get_bind().exec_driver_sql(sql)


def downgrade():
    raise NotImplementedError(
        "This migration does not support automatic downgrade"
    )
