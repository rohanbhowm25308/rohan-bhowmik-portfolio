# Student Education Flow

**AI-powered education administration prototype**  
Frontend: HTML, CSS, JavaScript | Backend: Python Flask | Database: SQLAlchemy + SQLite (local) / PostgreSQL (Render/Supabase).

This is the final **AI Robot Mentor + Spacious 3D Dashboard** edition, packaged for GitHub and Render.

## What's included

- Approved animated AI Robot Mentor login (moving headset/back dial, orbit lights, floating book and cap, blue energy aura).
- Responsive dark navy/blue glass-style 3D dashboard with a wider sidebar, larger typography, and section pop-up transitions.
- Students and guardian management; attendance entry and CSV import; attendance analytics and call logs.
- Consent-aware call-job generation and **simulated** parent responses for local demos.
- Optional Twilio API calling (requires credentials and verified configuration; not a fully conversational Sarvam AI voice agent).
- Record-management screens for fees, admission enquiries, PTM appointments, and parent feedback. **Automated outreach for these modules is not implemented.**
- JWT authentication, role checks, audit logs, and a health endpoint.

**Important:** This is an MVP/demo deployment, **not** a production-certified solution for real school or student data. Supabase Auth, row-level security, LangGraph multi-agent orchestration, Sarvam streaming STT/TTS, and the full automated dialer are not implemented. Do not use real student/guardian data in a public demo without appropriate safeguards and consent.

## Run locally

Use **Python 3.13** (see `.python-version`). Keep all `.py` files beside `app.py` at repository root.

```bash
python -m pip install -r requirements.txt
python app.py
```

Open `http://127.0.0.1:5000`.

Local demo account (only when `DEMO_MODE=true` in your private `.env`):
- Email: `admin@demo.school`
- Password: `ChangeMe123!`

The ZIP includes a `.env` with **dummy/placeholder values only**. It is intentionally ignored by Git. Never commit a filled `.env` file, private API keys, or live credentials.

## GitHub → Render

See **[GITHUB_RENDER_DEPLOY.md](GITHUB_RENDER_DEPLOY.md)** for the numbered push and deployment procedure.

The GitHub repository root should look like:

```text
Student-Education-Flow/
  app.py                  # root-level Flask entrypoint
  config.py
  database.py
  models.py
  security.py
  voice.py
  tasks.py
  scheduling.py
  requirements.txt
  .python-version
  .env.example
  .env                   # local only; Git ignores this
  .gitignore
  render.yaml
  Procfile
  templates/index.html
  static/css/...
  static/js/...
  static/images/...
  sample_data/attendance.csv
  test_app.py
```

On Render, configure a **Python Web Service** with:

```text
Build: pip install -r requirements.txt
Start: gunicorn app:app --bind 0.0.0.0:$PORT --workers 1 --threads 4 --timeout 120 --access-logfile -
Health: /api/health
```

Or import the included `render.yaml` as a Blueprint. It prompts for `DATABASE_URL`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` and generates `JWT_SECRET` automatically.

For production-style deployment, the app intentionally **fails startup** if you use SQLite, the sample admin password, demo mode, or an unsafe JWT secret. Use Supabase/managed PostgreSQL for durable data storage. Standard `postgres://` and `postgresql://` URLs are accepted and normalized to the installed Psycopg 3 driver. Use SSL where required by your database provider.

## Testing

```bash
python -m pytest -q test_app.py
```

Tests use an isolated SQLite database with dummy student data, without connecting to a real school or calling any parents.

## Current limitations

- Twilio code can initiate calls when properly configured, but live calling has not been independently validated with real credentials.
- Fee, admissions, PTM, and feedback modules store records but do not automatically call families.
- Authentication uses the application's JWT user table, not Supabase Auth or Supabase RLS.
- Database tables are initialized with `Base.metadata.create_all()` for MVP setup; use reviewed migrations before schema upgrades.
- Free Render services may spin down when idle and do **not** keep local SQLite databases on redeploy. Use PostgreSQL and expect cold-start delays on free service tiers.
