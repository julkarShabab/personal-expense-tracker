"""Small DB-API adapter: Neon PostgreSQL when hosted, SQLite for localhost."""
import sqlite3
from pathlib import Path
from threading import Lock
from urllib.parse import parse_qs, urlsplit

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
  id {identity},
  username TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at BIGINT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower ON users(lower(username));
CREATE TABLE IF NOT EXISTS ledgers (
  user_id {id_type} PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  revision BIGINT NOT NULL DEFAULT 0,
  state_json TEXT NOT NULL,
  updated_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id {id_type} NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  csrf TEXT NOT NULL,
  expires_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket TEXT PRIMARY KEY,
  window_start BIGINT NOT NULL,
  attempts INTEGER NOT NULL
);
"""


class DatabaseUnavailable(Exception):
    pass


class Result:
    def __init__(self, row, rowcount):
        self.row, self.rowcount = row, rowcount

    def fetchone(self):
        return self.row


class Connection:
    def __init__(self, raw, postgres, integrity_error, operational_error):
        self.raw, self.postgres = raw, postgres
        self.integrity_error = integrity_error
        self.operational_error = operational_error

    def execute(self, statement, params=()):
        cursor = self.raw.cursor()
        try:
            # All SQL is application-authored; only placeholder syntax changes.
            cursor.execute(statement.replace("?", "%s") if self.postgres else statement, params)
            row = cursor.fetchone() if cursor.description else None
            return Result(row, cursor.rowcount)
        except self.operational_error:
            raise DatabaseUnavailable("Database connection unavailable.") from None
        finally:
            cursor.close()

    def begin(self):
        self.execute("BEGIN" if self.postgres else "BEGIN IMMEDIATE")

    def commit(self):
        self.execute("COMMIT")

    def rollback(self):
        try:
            self.execute("ROLLBACK")
        except DatabaseUnavailable:
            pass

    def lock_rate_limits(self):
        # Auth is infrequent. A short transaction lock serializes rate-limit
        # counters across instances, including concurrent requests.
        if self.postgres:
            self.execute("LOCK TABLE rate_limits IN SHARE ROW EXCLUSIVE MODE")

    def close(self):
        self.raw.close()


class Database:
    def __init__(self, config):
        self.config = config
        self.url = config.get("DATABASE_URL", "").strip()
        self.postgres = bool(self.url)
        self.initialized = False
        self.lock = Lock()

    def open(self):
        if self.postgres:
            import psycopg2
            from psycopg2.extras import RealDictCursor
            try:
                parsed = urlsplit(self.url)
                # A URL, not a client-side credential or arbitrary DSN.
                if parsed.scheme not in {"postgres", "postgresql"} or not parsed.hostname:
                    raise ValueError
                sslmode = parse_qs(parsed.query).get("sslmode", ["require"])[-1]
                if self.config["PRODUCTION"] and sslmode not in {"require", "verify-ca", "verify-full"}:
                    raise ValueError
                opts = {"sslmode": sslmode, "connect_timeout": 8, "cursor_factory": RealDictCursor}
                raw = psycopg2.connect(self.url, **opts)
                raw.autocommit = True
            except (ValueError, psycopg2.Error):
                # Never return or log a DSN, even on malformed configuration.
                raise DatabaseUnavailable("PostgreSQL connection unavailable.") from None
            return Connection(raw, True, psycopg2.IntegrityError, (psycopg2.OperationalError, psycopg2.InterfaceError))
        if self.config["HOSTED"] or (self.config["PRODUCTION"] and not self.config["TESTING"]):
            raise DatabaseUnavailable("Set DATABASE_URL to the Neon connection string.")
        try:
            path = Path(self.config["DATABASE"])
            path.parent.mkdir(parents=True, mode=0o700, exist_ok=True)
            raw = sqlite3.connect(path, timeout=10, isolation_level=None)
            raw.row_factory = sqlite3.Row
            raw.execute("PRAGMA foreign_keys=ON")
            raw.execute("PRAGMA busy_timeout=10000")
            try:
                path.chmod(0o600)
            except OSError:
                pass
            return Connection(raw, False, sqlite3.IntegrityError, sqlite3.OperationalError)
        except (OSError, sqlite3.Error):
            raise DatabaseUnavailable("Local database unavailable.") from None

    def connect(self):
        db = self.open()
        try:
            if not self.initialized:
                with self.lock:
                    if not self.initialized:
                        self.initialize(db)
                        self.initialized = True
            return db
        except Exception:
            db.close()
            raise

    def initialize(self, db):
        if not db.postgres:
            journal = self.config["SQLITE_JOURNAL"]
            if journal not in {"WAL", "DELETE"}:
                raise RuntimeError("EXPENSE_SQLITE_JOURNAL must be WAL or DELETE.")
            db.execute("PRAGMA journal_mode=" + journal)
        db.begin()
        try:
            if db.postgres:
                # Transaction-scoped lock also works through Neon's pooler.
                # Concurrent cold starts cannot race table/index creation.
                db.execute("SELECT pg_advisory_xact_lock(2148013721)")
            schema = SCHEMA.format(
                identity="BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY" if db.postgres else "INTEGER PRIMARY KEY",
                id_type="BIGINT" if db.postgres else "INTEGER",
            )
            for statement in schema.split(";"):
                if statement.strip():
                    db.execute(statement)
            db.commit()
        except Exception:
            db.rollback()
            raise
