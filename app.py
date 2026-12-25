"""Lightweight Flask app with authenticated Neon/PostgreSQL or local SQLite ledgers."""
import hashlib
import json
import os
import re
import secrets
import time
from pathlib import Path
from urllib.parse import urlsplit

from flask import Flask, g, jsonify, redirect, render_template, request
from werkzeug.security import check_password_hash, generate_password_hash

from database import Database, DatabaseUnavailable
from ledger import initial_state, is_empty, validate_state

COOKIE = "expense_session"
SESSION_TTL = 7 * 24 * 60 * 60
USERNAME = re.compile(r"^[A-Za-z0-9_.-]{3,32}$")
AUTH_WINDOW = 15 * 60
PASSWORD_METHOD = "scrypt:32768:8:1"
# Dummy verification avoids a fast failure for an unknown username.
DUMMY_HASH = generate_password_hash(secrets.token_urlsafe(24), method=PASSWORD_METHOD)


def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def get_db():
    if "db" not in g:
        g.db = g.app.extensions["tracker_database"].connect()
    return g.db


def create_app(test_config=None):
    app = Flask(__name__, static_folder="public/static", static_url_path="/static", template_folder="templates")
    hosted = os.environ.get("VERCEL") == "1" or bool(os.environ.get("VERCEL_ENV"))
    production = hosted or os.environ.get("EXPENSE_ENV", "development") == "production"
    public_origin = os.environ.get("EXPENSE_PUBLIC_ORIGIN", "").rstrip("/")
    database = os.environ.get("EXPENSE_DATABASE", str(Path(__file__).resolve().parent / "data" / "expense.sqlite3"))
    app.config.update(
        DATABASE=database, DATABASE_URL=os.environ.get("DATABASE_URL", ""),
        HOSTED=hosted, PRODUCTION=production, PUBLIC_ORIGIN=public_origin,
        ALLOW_SIGNUP=os.environ.get("EXPENSE_ALLOW_SIGNUP", "1") == "1",
        SQLITE_JOURNAL=os.environ.get("EXPENSE_SQLITE_JOURNAL", "WAL").upper(),
        MAX_CONTENT_LENGTH=2 * 1024 * 1024,
    )
    if test_config:
        app.config.update(test_config)
    allowed_origins = set()
    if app.config["PRODUCTION"]:
        configured = app.config["PUBLIC_ORIGIN"]
        if configured:
            allowed_origins.add(configured)
        elif app.config["HOSTED"]:
            # Vercel provides the generated URL and stable production URL.
            # Preview deployments intentionally accept only their own host.
            names = ["VERCEL_URL"]
            if os.environ.get("VERCEL_ENV") == "production":
                names.append("VERCEL_PROJECT_PRODUCTION_URL")
            for name in names:
                host = os.environ.get(name)
                if host:
                    allowed_origins.add("https://" + host)
        if not allowed_origins:
            raise RuntimeError("Set EXPENSE_PUBLIC_ORIGIN to the full HTTPS origin in production.")
        trusted_hosts = []
        for value in allowed_origins:
            origin = urlsplit(value)
            if origin.scheme != "https" or not origin.hostname or origin.path or origin.query or origin.fragment or origin.username or origin.password:
                raise RuntimeError("Invalid HTTPS origin.")
            trusted_hosts.append(origin.hostname)
        app.config["TRUSTED_HOSTS"] = trusted_hosts
    # No connection, file creation or schema migration during Vercel build/import.
    app.extensions["tracker_database"] = Database(app.config)

    @app.before_request
    def attach_app():
        g.app = app
        g.session = None
        if request.path.startswith("/static/"):
            return
        token = request.cookies.get(COOKIE, "")
        if token and len(token) <= 256:
            g.session = get_db().execute(
                "SELECT s.token_hash,s.user_id,s.csrf,s.expires_at,u.username FROM sessions s JOIN users u ON u.id=s.user_id "
                "WHERE s.token_hash=? AND s.expires_at>?", (token_hash(token), int(time.time()))
            ).fetchone()

    @app.teardown_appcontext
    def close_db(_error=None):
        if "db" in g:
            g.db.close()

    @app.after_request
    def headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Content-Security-Policy"] = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        if app.config["PRODUCTION"]:
            response.headers["Strict-Transport-Security"] = "max-age=31536000"
        if not request.path.startswith("/static/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    def error(message, code=400):
        return jsonify(error=message), code

    def request_json():
        # A non-simple custom header and origin check block cross-site form and fetch requests.
        if not request.is_json or request.headers.get("X-Expense-Request") != "1":
            return None, error("Invalid request.", 400)
        origin = request.headers.get("Origin")
        expected = ("https://" + request.host) if app.config["PRODUCTION"] else (app.config["PUBLIC_ORIGIN"] or request.host_url.rstrip("/"))
        if app.config["PRODUCTION"] and expected not in allowed_origins:
            return None, error("Untrusted origin.", 403)
        if origin and origin != expected:
            return None, error("Cross-origin request rejected.", 403)
        if request.headers.get("Sec-Fetch-Site") == "cross-site":
            return None, error("Cross-origin request rejected.", 403)
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return None, error("Invalid JSON.", 400)
        return data, None

    def protect_write():
        if not g.session:
            return None, error("Please log in again.", 401)
        data, failure = request_json()
        if failure:
            return None, failure
        supplied = request.headers.get("X-CSRF-Token", "")
        if not secrets.compare_digest(supplied, g.session["csrf"]):
            return None, error("Session verification failed. Reload and try again.", 403)
        return data, None

    def rate_limit(username, purpose):
        """Atomic fixed-window rate limiting across worker processes."""
        now = int(time.time())
        keys = [(f"{purpose}:user:{username.lower()}", 8), (f"{purpose}:ip:{request.remote_addr or 'unknown'}", 30)]
        db = get_db()
        db.begin()
        try:
            db.lock_rate_limits()
            db.execute("DELETE FROM rate_limits WHERE window_start<?", (now - AUTH_WINDOW,))
            blocked = False
            for bucket, limit in keys:
                row = db.execute("SELECT window_start,attempts FROM rate_limits WHERE bucket=?", (bucket,)).fetchone()
                if row and row["attempts"] >= limit:
                    blocked = True
            if not blocked:
                for bucket, _ in keys:
                    db.execute("INSERT INTO rate_limits(bucket,window_start,attempts) VALUES(?,?,1) "
                               "ON CONFLICT(bucket) DO UPDATE SET attempts=rate_limits.attempts+1", (bucket, now))
            db.commit()
            return blocked
        except Exception:
            db.rollback()
            raise

    def set_session(user_id):
        token = secrets.token_urlsafe(32)
        csrf = secrets.token_urlsafe(32)
        db = get_db()
        now = int(time.time())
        db.execute("DELETE FROM sessions WHERE expires_at<=?", (now,))
        if g.session:
            db.execute("DELETE FROM sessions WHERE token_hash=?", (g.session["token_hash"],))
        db.execute("INSERT INTO sessions(token_hash,user_id,csrf,expires_at) VALUES(?,?,?,?)",
                   (token_hash(token), user_id, csrf, now + SESSION_TTL))
        response = jsonify(ok=True)
        response.set_cookie(COOKIE, token, max_age=SESSION_TTL, httponly=True,
                            secure=app.config["PRODUCTION"], samesite="Strict", path="/")
        return response

    @app.get("/")
    def dashboard():
        if not g.session:
            return redirect("/login")
        return render_template("dashboard.html", username=g.session["username"])

    @app.get("/login")
    def login_page():
        if g.session:
            return redirect("/")
        return render_template("auth.html", allow_signup=app.config["ALLOW_SIGNUP"])

    @app.get("/healthz")
    def health():
        get_db().execute("SELECT 1")
        return jsonify(status="ok")

    @app.post("/api/signup")
    def signup():
        if not app.config["ALLOW_SIGNUP"]:
            return error("Registration is disabled.", 403)
        data, failure = request_json()
        if failure:
            return failure
        username, password = data.get("username"), data.get("password")
        if not isinstance(username, str) or not USERNAME.fullmatch(username):
            return error("Username must be 3–32 letters, numbers, dots, hyphens or underscores.")
        if not isinstance(password, str) or len(password) < 5 or len(password) > 128 or len(password.encode("utf-8", errors="replace")) > 512 or any(0xD800 <= ord(c) <= 0xDFFF for c in password):
            return error("Password must contain 5–128 characters.")
        if rate_limit(username, "signup"):
            return error("Too many attempts. Try again in 15 minutes.", 429)
        password_hash = generate_password_hash(password, method=PASSWORD_METHOD)
        db = get_db()
        db.begin()
        try:
            cursor = db.execute("INSERT INTO users(username,password_hash,created_at) VALUES(?,?,?) RETURNING id",
                                (username, password_hash, int(time.time())))
            user_id = cursor.fetchone()["id"]
            db.execute("INSERT INTO ledgers(user_id,revision,state_json,updated_at) VALUES(?,0,?,?)",
                       (user_id, json.dumps(initial_state(), separators=(",", ":")), int(time.time())))
            db.commit()
        except db.integrity_error:
            db.rollback()
            return error("Username unavailable.", 409)
        except Exception:
            db.rollback()
            raise
        return set_session(user_id)

    @app.post("/api/login")
    def login():
        data, failure = request_json()
        if failure:
            return failure
        username, password = data.get("username"), data.get("password")
        if not isinstance(username, str) or not USERNAME.fullmatch(username) or not isinstance(password, str) or len(password) > 128 or len(password.encode("utf-8", errors="replace")) > 512 or any(0xD800 <= ord(c) <= 0xDFFF for c in password):
            return error("Invalid username or password.", 401)
        if rate_limit(username, "login"):
            return error("Too many attempts. Try again in 15 minutes.", 429)
        user = get_db().execute("SELECT id,password_hash FROM users WHERE lower(username)=lower(?)", (username,)).fetchone()
        if not check_password_hash(user["password_hash"] if user else DUMMY_HASH, password) or not user:
            return error("Invalid username or password.", 401)
        get_db().execute("DELETE FROM rate_limits WHERE bucket=?", ("login:user:" + username.lower(),))
        return set_session(user["id"])

    @app.post("/api/logout")
    def logout():
        _, failure = protect_write()
        if failure:
            return failure
        get_db().execute("DELETE FROM sessions WHERE token_hash=?", (g.session["token_hash"],))
        response = jsonify(ok=True)
        response.delete_cookie(COOKIE, path="/", secure=app.config["PRODUCTION"], httponly=True, samesite="Strict")
        return response

    @app.get("/api/state")
    def read_state():
        if not g.session:
            return error("Please log in again.", 401)
        row = get_db().execute("SELECT revision,state_json FROM ledgers WHERE user_id=?", (g.session["user_id"],)).fetchone()
        state = json.loads(row["state_json"])
        # Existing ledgers and offline JSON exports predate the optional budgets field.
        state.setdefault("budgets", [])
        return jsonify(state=state, revision=row["revision"], csrf=g.session["csrf"], username=g.session["username"])

    def write_state(import_only=False):
        data, failure = protect_write()
        if failure:
            return failure
        revision = data.get("revision")
        if type(revision) is not int or revision < 0:
            return error("Invalid revision.")
        try:
            sanitized = validate_state(data.get("state"))
        except ValueError as e:
            return error(str(e))
        except (TypeError, OverflowError):
            return error("Invalid ledger.")
        state_json = json.dumps(sanitized, separators=(",", ":"), ensure_ascii=False)
        db = get_db()
        user_id = g.session["user_id"]
        db.begin()
        try:
            if import_only or data.get("budgetSchema") != 1:
                row = db.execute("SELECT state_json,revision FROM ledgers WHERE user_id=?" + (" FOR UPDATE" if db.postgres else ""), (user_id,)).fetchone()
                existing = json.loads(row["state_json"])
                if import_only and not is_empty(existing):
                    db.rollback()
                    return error("Import is only available for a new, empty tracker.", 409)
                # An older browser tab must not silently unlink budget expenses or erase budgets.
                if existing.get("budgets") and data.get("budgetSchema") != 1:
                    db.rollback()
                    return error("Tracker updated. Reload the page before saving budget-related records.", 409)
            result = db.execute("UPDATE ledgers SET state_json=?,revision=revision+1,updated_at=? "
                                "WHERE user_id=? AND revision=?", (state_json, int(time.time()), user_id, revision))
            if result.rowcount != 1:
                db.rollback()
                return error("Your records changed on another device. Reload and retry.", 409)
            db.commit()
        except Exception:
            db.rollback()
            raise
        return jsonify(state=sanitized, revision=revision + 1)

    @app.put("/api/state")
    def update_state():
        return write_state()

    @app.post("/api/import")
    def import_state():
        return write_state(import_only=True)

    @app.errorhandler(413)
    def too_big(_error):
        return error("Record file is too large (2 MB limit).", 413)

    @app.errorhandler(DatabaseUnavailable)
    def unavailable(_error):
        return error("Database unavailable. Check the server configuration or try again shortly.", 503)

    return app


# Vercel's Flask runtime discovers this WSGI instance.
app = create_app()


if __name__ == "__main__":
    # Development only; intentionally bound to localhost.
    app.run(host="127.0.0.1", port=int(os.environ.get("PORT", "8000")), debug=False)
