"""Checksummed PostgreSQL migration runner for HITMAN 360."""

from __future__ import annotations

import hashlib
import logging
import re
from pathlib import Path

from sqlalchemy import text

from database import engine

LOGGER = logging.getLogger("hitman360.migrations")
MIGRATIONS_DIR = Path(__file__).resolve().parent / "migrations"
_DOLLAR_QUOTE = re.compile(r"\$[A-Za-z_][A-Za-z0-9_]*\$|\$\$")


def split_sql_statements(sql: str) -> list[str]:
    """Split SQL on semicolons outside strings, quoted identifiers and comments.

    This lexer supports line comments, nested block comments, quoted strings,
    quoted identifiers, and PostgreSQL dollar-quoted blocks. It avoids breaking
    statements when comments or values contain semicolons.
    """
    statements: list[str] = []
    buffer: list[str] = []
    index = 0
    length = len(sql)
    in_single_quote = False
    in_double_quote = False
    in_line_comment = False
    block_comment_depth = 0
    dollar_quote: str | None = None

    while index < length:
        char = sql[index]
        next_char = sql[index + 1] if index + 1 < length else ""

        if in_line_comment:
            buffer.append(char)
            if char == "\n":
                in_line_comment = False
            index += 1
            continue

        if block_comment_depth:
            if char == "/" and next_char == "*":
                buffer.extend((char, next_char))
                block_comment_depth += 1
                index += 2
                continue
            if char == "*" and next_char == "/":
                buffer.extend((char, next_char))
                block_comment_depth -= 1
                index += 2
                continue
            buffer.append(char)
            index += 1
            continue

        if dollar_quote:
            if sql.startswith(dollar_quote, index):
                buffer.append(dollar_quote)
                index += len(dollar_quote)
                dollar_quote = None
            else:
                buffer.append(char)
                index += 1
            continue

        if in_single_quote:
            buffer.append(char)
            if char == "'" and next_char == "'":
                buffer.append(next_char)
                index += 2
                continue
            if char == "'":
                in_single_quote = False
            elif char == "\\" and next_char:
                buffer.append(next_char)
                index += 2
                continue
            index += 1
            continue

        if in_double_quote:
            buffer.append(char)
            if char == '"' and next_char == '"':
                buffer.append(next_char)
                index += 2
                continue
            if char == '"':
                in_double_quote = False
            index += 1
            continue

        if char == "-" and next_char == "-":
            buffer.extend((char, next_char))
            in_line_comment = True
            index += 2
            continue

        if char == "/" and next_char == "*":
            buffer.extend((char, next_char))
            block_comment_depth = 1
            index += 2
            continue

        if char == "'":
            buffer.append(char)
            in_single_quote = True
            index += 1
            continue

        if char == '"':
            buffer.append(char)
            in_double_quote = True
            index += 1
            continue

        if char == "$":
            match = _DOLLAR_QUOTE.match(sql, index)
            if match:
                dollar_quote = match.group(0)
                buffer.append(dollar_quote)
                index = match.end()
                continue

        if char == ";":
            statement = "".join(buffer).strip()
            if statement:
                statements.append(statement)
            buffer.clear()
            index += 1
            continue

        buffer.append(char)
        index += 1

    trailing = "".join(buffer).strip()
    if trailing:
        statements.append(trailing)
    return statements


def run_migrations() -> list[str]:
    """Apply unapplied SQL migrations in filename order.

    Each migration and its checksum record share a transaction. Previously
    applied migrations are immutable; changing one requires a new version.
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

            for statement in split_sql_statements(sql):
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
