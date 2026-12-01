# SAHAKARYA

SAHAKARYA is a team workspace MVP with cookie-based authentication, workspace invitations, projects, and real-time conversations powered by Stream Chat.

## Requirements

- Node.js 22.18+
- Python 3.12+
- Docker Desktop (or another local PostgreSQL 16 instance)
- A Stream Chat app for real messaging

## Configure and start PostgreSQL

```powershell
if (!(Test-Path .\backend\.env)) { Copy-Item .\.env.example .\backend\.env }
docker compose up -d postgres
```

The backend reads `backend/.env`. Keep any existing file there so its Stream credentials are preserved. Set `DATABASE_URL` in `backend/.env` if your local PostgreSQL credentials or port differ. Stream credentials are optional for authentication, workspaces, and projects, but required for messaging.

## Start the backend

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

The API is available at `http://localhost:8000`, with interactive docs at `/docs`.

## Start the frontend

In another terminal from the repository root:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` requests to the backend so the HTTP-only session cookie works in local development.

## Stream Chat setup

Create a Chat app in the [Stream Dashboard](https://dashboard.getstream.io/). Add its credentials to `.env`:

```dotenv
STREAM_API_KEY=your_public_api_key
STREAM_API_SECRET=your_server_secret
```

Restart the backend. The API secret stays on the server. The frontend receives only the public key and a signed user token. If credentials are absent, the Messages page shows a configuration error while the rest of the app remains usable.

## Hackathon demo

1. Register Vinay and create the `Limitless` workspace.
2. Open **Team**, generate an invitation code, and copy it.
3. Register Shashank in another browser and join with that code.
4. Open **Messages** in both browsers and send messages in `#general`.
5. Create `SAHAKARYA Development` under **Projects**, then open its chat from Messages.

Workspace and project channel IDs are derived from database UUIDs. The backend checks workspace membership and reconciles Stream members whenever it provisions a channel.

## Tests and build

```powershell
cd backend
pytest
cd ..\frontend
npm run lint
npm run build
```

Backend tests use SQLite and mocked Stream calls; they do not verify a live Stream account. Real-time delivery and persisted history require valid Stream credentials.
