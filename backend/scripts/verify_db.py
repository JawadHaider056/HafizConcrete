"""Post-restore / post-migration verification. Exit code 1 if anything is wrong.
   DATABASE_URL=... python -m scripts.verify_db"""
import sys
from sqlalchemy.orm import Session
from app.db import engine
from scripts.integrity import check, counts

with Session(engine) as db:
    print("Row counts:")
    for k, v in counts(db).items():
        print(f"  {k:20} {v:>8}")
    problems = check(db)
print("Integrity: PASSED" if not problems else "Integrity: FAILED\n  " + "\n  ".join(problems))
sys.exit(1 if problems else 0)
