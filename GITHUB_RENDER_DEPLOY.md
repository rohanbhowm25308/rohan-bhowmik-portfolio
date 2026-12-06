# Deploy Student Education Flow: GitHub → Render

This guide is for the approved Student Education Flow **Flask + AI Mentor + Spacious 3D Dashboard** build.

## A. Extract and verify the project

1. Unzip `Student-Education-Flow-Final-GitHub-Render.zip`.
2. Open **the folder named `Student-Education-Flow`** in VS Code. The terminal must be inside the directory containing `app.py`, `render.yaml`, `templates/` and `static/`.
3. Keep `.env` on your computer. It contains **local demo placeholders**, not real production secrets.
4. Optionally check the local app by running `python -m pip install -r requirements.txt` followed by `python app.py`.

## B. Push to GitHub from VS Code

1. On GitHub, create an **empty** repository, such as `Student-Education-Flow` (do not initialize it with a README).
2. Inside the extracted `Student-Education-Flow` folder, open the VS Code terminal and run:

   ```bash
   git init
   git add .
   git status
   git commit -m "Final Student Education Flow Flask website"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
   git push -u origin main
   ```

   Replace `YOUR-USERNAME` and `YOUR-REPO` with your GitHub values. GitHub may ask you to authenticate using your browser or a personal access token.

3. **Before `git commit`**, inspect `git status`: **`.env` must NOT appear**. It is excluded by `.gitignore` and must not be uploaded manually through the GitHub website. `.env.example` **should** appear because it contains only safe placeholders.
4. GitHub should display `app.py` and `render.yaml` **at the repository root**, not inside a second nested folder.

If your repository already contains a project or `origin` exists, do not run the initialization commands blindly; use your current repository's normal push workflow.

## C. Set up the PostgreSQL database first

Render's filesystem is temporary: **do not deploy this app in production mode with the local SQLite file**. Use a Supabase PostgreSQL project or another persistent PostgreSQL provider.

1. Create/open a PostgreSQL database in Supabase.
2. Copy the **database connection string**, not the Supabase project URL or anon key.
3. For this project, use an SQLAlchemy-compatible URL such as:

   ```text
   postgresql+psycopg://DB_USER:URL_ENCODED_PASSWORD@DB_HOST:5432/postgres?sslmode=require
   ```

   You may also paste a standard `postgresql://` or `postgres://` URL: `database.py` normalizes it to the installed Psycopg 3 driver. If the provider requires a pooler/IPv4 connection, use the provider's pooler host and port. URL-encode special characters in passwords.
4. **Never** include that URL or password in GitHub files or commit messages.

## D. Create the Render Web Service

1. Go to Render → **New → Web Service** and connect your GitHub repository. Alternatively, choose **New → Blueprint** to use `render.yaml`.
2. For manual Web Service setup:
   - **Language/runtime:** Python 3
   - **Root directory:** blank (because `app.py` is at repository root)
   - **Build command:** `pip install -r requirements.txt`
   - **Start command:** `gunicorn app:app --bind 0.0.0.0:$PORT --workers 1 --threads 4 --timeout 120 --access-logfile -`
   - **Health check path:** `/api/health`
   - **Plan:** Free for testing (if available to your account). Use a suitable paid plan for reliable production service.
3. Python version comes from `.python-version` (`3.13`).
4. In **Render → Environment**, add these settings:

   | Variable | Value |
   |---|---|
   | `APP_ENV` | `production` |
   | `DEMO_MODE` | `false` |
   | `DATABASE_URL` | your private PostgreSQL connection string |
   | `JWT_SECRET` | a strong unique random secret, 32+ characters (Blueprint generates one) |
   | `ADMIN_EMAIL` | your chosen administrator email |
   | `ADMIN_PASSWORD` | unique strong password, **at least 12 characters**, not the demo password |
   | `ADMIN_SCHOOL` | your institution's name (optional) |

   Generate a strong local signing secret with:

   ```bash
   python -c "import secrets; print(secrets.token_urlsafe(48))"
   ```

5. Deploy and open `https://YOUR-SERVICE.onrender.com`. The health endpoint `https://YOUR-SERVICE.onrender.com/api/health` should respond with JSON containing `"status":"ok"`.
6. Sign in with the **ADMIN_EMAIL and ADMIN_PASSWORD you entered in Render**, NOT the demo credentials shown on the local login mockup. In production the login fields are intentionally blank; local demo credentials are shown only when `DEMO_MODE=true`.
7. After you know your live domain, set `BASE_URL=https://YOUR-SERVICE.onrender.com` in the Render Environment settings **before** enabling live Twilio calls.

**Note on admin credentials:** `ADMIN_EMAIL`/`ADMIN_PASSWORD` create the first admin **only when the database is empty**. Changing those environment variables later does not reset an existing admin account. Use a fresh database for a new demo or implement a secure credential-reset flow.

## E. Readiness and limitations

- The website, dashboard, student records, attendance, reports, and initial admin account can run on Render once dependencies install and a PostgreSQL database connects.
- Production mode intentionally **does not seed demo students** and **disables simulated parent response entry**. You start with a clean institution and add students yourself.
- Full conversational Sarvam AI voice calling, LangGraph orchestration, Supabase Auth/RLS and fully automated fee/PTM/admissions agents are **not complete** in this prototype.
- Do not switch on outbound calling using real numbers without authorized consent, secure provider setup and operational/legal review.
- On Render Free, an idle service can spin down and cold-start slowly. Persistent PostgreSQL is required for durable records; local SQLite files are lost when the instance restarts.
- Render auto-deploys after subsequent GitHub pushes if Auto Deploy is enabled.

## F. Troubleshooting

- **Build failed:** Check Render build logs; confirm `requirements.txt` exists at the repository root and `.python-version` is present.
- **Application failed to start:** Check runtime logs for `DATABASE_URL`, `JWT_SECRET`, `ADMIN_PASSWORD` or `DEMO_MODE` startup validation errors. Set real values in Render's Environment tab and redeploy.
- **Could not connect to PostgreSQL:** Confirm host/port, credentials, password URL encoding, SSL, network accessibility, and whether your DB provider requires its pooler endpoint.
- **Login not working:** Use Render's admin credentials and check whether the database was previously seeded with different ones.
- **Missing animation/styling:** Use a hard reload (Ctrl + Shift + R) and confirm `static/` and `templates/` were committed.
- **Database data disappears:** You are probably running SQLite on ephemeral storage. Set `DATABASE_URL` to your persistent PostgreSQL database instead.
