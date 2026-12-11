"""Guards for data safety: migrations must match the models and must not destroy data unless explicitly approved."""
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DESTRUCTIVE = re.compile(r"op\.(drop_table|drop_column|drop_constraint)|DELETE\s+FROM|TRUNCATE|DROP\s+TABLE", re.I)


def test_no_unapproved_destructive_migrations():
    for f in (ROOT / "alembic" / "versions").glob("*.py"):
        text = f.read_text()
        # downgrade() is allowed to drop things; only inspect upgrade()
        upgrade = text.split("def downgrade", 1)[0]
        if DESTRUCTIVE.search(upgrade):
            assert "DESTRUCTIVE-APPROVED" in text, f"{f.name} drops/deletes data in upgrade(); add '# DESTRUCTIVE-APPROVED: <who/when>' after a backup"


def test_migrations_apply_cleanly_and_match_models(tmp_path):
    env = {"DATABASE_URL": f"sqlite:///{tmp_path/'m.db'}", "PATH": "/usr/bin:/bin:/usr/local/bin", "PYTHONPATH": str(ROOT)}
    for cmd in (["upgrade", "head"], ["check"]):
        r = subprocess.run([sys.executable, "-m", "alembic", *cmd], cwd=ROOT, env=env, capture_output=True, text=True)
        assert r.returncode == 0, r.stderr + r.stdout
