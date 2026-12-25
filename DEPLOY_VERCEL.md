# Deploy My Expense Tracker on Vercel + Neon

Use the free Vercel Hobby and Neon Free plans for personal use within their usage limits. No paid add-on, VPS, Nginx, Docker, manual database migration or separate frontend host is required.

## 1. Create your Neon project

1. Sign in at https://console.neon.tech/ and create a project on the Free plan. A dedicated project keeps your financial data separate.
2. From the project dashboard, open **Connect**. Choose the default database and owner role, and turn **Connection pooling** on.
3. Copy the PostgreSQL connection string. It will look like this (example, not a working credential):

   `postgresql://USERNAME:PASSWORD@YOUR-ENDPOINT-pooler.REGION.aws.neon.tech/DBNAME?sslmode=require&channel_binding=require`

   Keep the connection string private. It includes the database password. Do not commit it to Git, send it in chat, or put it in frontend JavaScript.

## 2. Put the application in GitHub

1. Extract the ZIP.
2. Create a **new private** GitHub repository, e.g. `personal-expense-tracker`.
3. Upload the contents **inside** the extracted application folder, including hidden configuration files. The repo root must contain `app.py`, `database.py`, `requirements.txt`, `vercel.json`, `templates/` and `public/`.

If you prefer Git, from the extracted application directory:

```bash
git init
git add .
git commit -m "Personal expense tracker"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/personal-expense-tracker.git
git push -u origin main
```

The repository should contain source code only, not your personal data, local SQLite file or database connection string. The supplied .gitignore excludes local data and .env files.

## 3. Deploy on Vercel

1. Sign in at https://vercel.com/dashboard.
2. Choose **Add New → Project** and import your new repository.
3. Select the **Flask** framework (usually auto-detected). Keep the root directory at the folder containing app.py and leave build/output commands at their framework defaults.
4. Under **Environment Variables**, add:

   | Name | Value | Environment |
   |---|---|---|
   | `DATABASE_URL` | Your actual pooled Neon connection string | Production |
   | `EXPENSE_ENV` | `production` | Production |
   | `EXPENSE_ALLOW_SIGNUP` | `1` | Production |

   Keep the database URL marked sensitive, if that option is available. Use a dedicated test Neon branch/URL if you want preview deployments. Do not connect previews to your real financial data. By default, a preview has no production DB credentials and cannot save.
5. Keep Vercel system environment variables enabled (Project Settings → Environment Variables). The app automatically accepts Vercel's generated deployment hostname and the stable production hostname. If you use a custom domain or system variables are disabled, set `EXPENSE_PUBLIC_ORIGIN` to the exact public HTTPS URL (no trailing slash), e.g. `https://my-expense-tracker.vercel.app`, then redeploy. When you set this variable, use that exact domain to open the app.
6. Deploy. Open your project's **production** HTTPS URL.

## 4. Create your account and verify saving

- Visit `/healthz` on your production URL. The response should be `{"status":"ok"}`; this verifies the database connection and initializes the schema. A 503 means the database is unavailable or DATABASE_URL is missing/incorrect.
- Open the login page. Sign up with a username and a unique strong password (at least 12 characters).
- Record a small **test** salary and expense; log out and log back in; verify the totals. Open the same production URL from your phone and verify the same records. Clear test records using the confirmed reset option.
- In Vercel, change `EXPENSE_ALLOW_SIGNUP` to `0` and **redeploy**. This keeps your own login working but closes registration. Use a strong password and keep it somewhere safe; there is no email recovery.
- To migrate previous data, import the JSON into your empty account using the instructions in README.md.

You're done. Use the same production URL and credentials on every device. Keep your database and Vercel projects active; don't delete either project while using the tracker.

## If anything fails

- A blank or missing page: confirm Flask preset and the root directory, review Vercel deployment logs.
- 400 or 403 on login: use the correct production HTTPS domain; check EXPENSE_PUBLIC_ORIGIN and system variables.
- 503: verify the Neon project is active, the connection string is correct and available in the Production environment, and it contains sslmode=require or stronger. Redeploy after updating variables.
- Slow first request: Neon may need to resume from inactivity. Try again after a moment.
- Quotas: keep the application tab closed when not in use. The app pauses background synchronization when idle for two minutes to limit unnecessary compute use. Free-tier limits can change.
- If you have already used an earlier local edition, export your records rather than uploading its SQLite file to Vercel.

Official documentation:
- https://vercel.com/docs/frameworks/backend/flask
- https://vercel.com/docs/environment-variables
- https://vercel.com/docs/environment-variables/system-environment-variables
- https://neon.com/docs/connect/connection-pooling
- https://neon.com/docs/introduction/plans
