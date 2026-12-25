# My Expense Tracker — Vercel + Neon

The same personal tracker, login screen and dashboard, adapted for free-tier cloud hosting. Built with HTML, CSS, vanilla JavaScript, Flask and PostgreSQL (Neon). No React, frontend build tools, always-running server or additional API service.

## Deploy

Follow **DEPLOY_VERCEL.md** for the short GitHub → Neon → Vercel walkthrough. The project is ready to deploy but does not include an active hosting account or real database credentials.

The application uses Neon through the server-side `DATABASE_URL` environment variable. It creates its four tables automatically the first time the database is accessed. It never uses SQLite in Vercel or ordinary production mode. Static CSS/JS are served from `public/static` so Vercel can cache them without invoking Flask. There are just two direct Python dependencies: Flask and the PostgreSQL driver.

## Try locally (optional)

Use Python 3.12. Extract the ZIP and open a terminal inside the project folder.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python app.py
```

Open http://127.0.0.1:8000. If you have not set `DATABASE_URL`, a local-only SQLite database is used at `data/expense.sqlite3`. To test PostgreSQL locally, set a **separate development database** URL before running the app. Do not use the production database for development tests. Local development is not an internet-facing server.

On Windows, activate with `.venv\Scripts\activate`.

## Existing tracker records

If you already recorded data in the original offline HTML tracker, use the included migration edition:

1. Locate the original `My_Expense_Tracker.html` on your computer. Keep a separate copy of the original file.
2. Temporarily replace it at exactly the **same filename and absolute file path** with the file in `migration/My_Expense_Tracker.html`.
3. Open that file using the **same browser profile** you used previously. Click **Export migration JSON**. This button reads and exports the existing browser records; it does not reset them.
4. Open the web edition, sign up, then use **Import / export data → Import existing JSON data**. Select the downloaded JSON file.
5. Verify the accounts and totals. Import is only accepted by an empty account to prevent accidental overwrites.

File-URL browser storage behavior varies. If a new path or browser profile appears empty, do not reset or re-enter data; return to the original file location/profile. The web edition also supports exporting a complete JSON data file separately from the date-range CSV reports.

If you used the previous Flask/SQLite edition, log into that old app and use **Import / export data → Export complete data (JSON)**. Sign up on the new hosted app, then import the JSON into the empty new account. Username/password credentials and old session tokens do not migrate; financial records do. Keep the old database until you verify the import.

## All previous features

- Fixed expenses are reserved without deducting from the source account until paid; paying a reserved bill never subtracts it twice.
- Monthly salary and extra income, multiple named bank/MFS accounts, cash, recorded account transfers.
- Breakfast, lunch, dinner, snacks, transport, Other, and custom categories.
- Account dropdown for every payment, expense date and amount, edit/delete, insufficient-balance checks.
- Daily, weekly (Monday–Sunday) and monthly expense history and category breakdown; clickable spending heatmap.
- CSV export with inclusive date range and transaction-type options.
- Reset filters and confirmed reset of the authenticated user's financial records.
- Responsive, separate dashboard and management pages.


## Security and storage

Each user has their own ledger. Passwords are salted and hashed with scrypt. Sessions use random opaque tokens (only token digests are stored in the database), HttpOnly/SameSite cookies, Secure cookies in production, CSRF checks, same-origin validation, login/signup throttling and server-side ledger validation. Updates require a matching revision, preventing accidental overwrites by simultaneous devices. Neon connections require TLS in production. No database credentials are sent to the browser.

The app refreshes on load, on focus and every 15 seconds while actively used. After two minutes of browser inactivity it pauses automatic background requests and resumes on interaction, to reduce usage of Neon's free compute allocation. A currently open edit dialog may defer refresh; mismatched revisions are safely rejected. First access after an idle database may take longer.

The personal-use app retains the existing 2 MB request limit and 20,000 transaction cap per ledger (the request limit can be reached earlier). Amounts use integer paisa. There is no email/password recovery, so keep your password safe. For a personal deployment, disable new registrations after creating your own account. This is not an independently security-audited application.

## Tests

```bash
python -m unittest discover -s tests -v
node tests/test_ledger.js # Node is needed only to run this optional regression test
```

The PostgreSQL integration tests use a separate test database URL in the environment as `TEST_DATABASE_URL`; each test creates and removes a randomly named test schema. Do not point it at your live Neon database. This suite tests auth, concurrent migrations, concurrent signup, multiple devices, user isolation, revision conflicts, CSV/calculation regressions, import, logout, reset, server-side validation and deployment configuration. Without a test URL, only the local tests run.

## Files

- `app.py` — Flask app and Vercel entry point
- `database.py` — PostgreSQL adapter, local SQLite support, safe automatic schema setup
- `ledger.py` — server-side validation
- `templates/` and `public/static/` — original frontend
- `vercel.json` — Vercel deployment configuration
- `requirements.txt` — Python dependencies
- `migration/` — offline HTML migration/export edition
- `tests/` — regression tests
- `DEPLOY_VERCEL.md` — deployment steps
