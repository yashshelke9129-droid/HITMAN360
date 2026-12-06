"""Versioned, idempotent PostgreSQL migration runner for HITMAN 360."""

from __future__ import annotations

import hashlib
import logging
from pathlib import Path

from sqlalchemy import text

from database import engine

LOGGER = logging.getLogger("hitman360.migrations")
MIGRATIONS_DIR = Path(__file__).resolve().parent / "migrations"


def run_migrations() -> list[str]:
    """Apply unapplied SQL migrations in filename order.

    Each migration is executed and recorded in the same database transaction.
    A changed historical migration is rejected to prevent silent drift.
    """
    applied_now: list[str] = []
    with engine.begin() as connection:
        connection.execute(
            text(
                """
                CREATE TABLE IF NOT EXISTS schema_migrations (
                    version TEXT PRIMARY KEY,
                    checksum TEXT NOT NULL,
                    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """
            )
        )

        for migration_path in sorted(MIGRATIONS_DIR.glob("*.sql")):
            version = migration_path.stem
            sql = migration_path.read_text(encoding="utf-8")
            checksum = hashlib.sha256(sql.encode("utf-8")).hexdigest()

            current = connection.execute(
                text("SELECT checksum FROM schema_migrations WHERE version = :version"),
                {"version": version},
            ).scalar_one_or_none()

            if current is not None:
                if current != checksum:
                    raise RuntimeError(
                        f"Migration {version} was modified after being applied. "
                        "Create a new migration instead of editing history."
                    )
                continue

            # The migration files intentionally contain plain SQL statements,
            # so splitting on semicolons avoids driver-specific multi-command behaviour.
            for statement in sql.split(";"):
                statement = statement.strip()
                if statement:
                    connection.exec_driver_sql(statement)

            connection.execute(
                text(
                    """
                    INSERT INTO schema_migrations (version, checksum)
                    VALUES (:version, :checksum)
                    """
                ),
                {"version": version, "checksum": checksum},
            )
            applied_now.append(version)
            LOGGER.info("Applied database migration %s", version)

    return applied_now


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    completed = run_migrations()
    print("Applied migrations: " + (", ".join(completed) if completed else "database is current"))
