# FastAPI + React boilerplate

Monorepo with a **FastAPI** backend (managed by **uv**) and a **React + Vite** frontend. A single **`.env`** at the repository root configures local development; production uses the same variables plus optional overrides for TLS and reverse proxies.

## Requirements

- **Python** 3.11+
- **[uv](https://docs.astral.sh/uv/)** (installs the backend virtualenv and dependencies)
- **Node.js** 20+ and **npm** (for the frontend)

## Installation

1. Clone the repository and enter the project directory.

2. Copy the environment template and edit values to match your machine:

   ```bash
   cp .env.example .env
   ```

3. Install the backend:

   ```bash
   cd backend
   uv sync
   cd ..
   ```

4. Install the frontend:

   ```bash
   cd frontend
   npm install
   cd ..
   ```

## Local development

1. Start the API (from `backend/`, reads the root `.env`):

   ```bash
   cd backend
   uv run python -m app
   ```

2. In another terminal, start Vite (from `frontend/`):

   ```bash
   cd frontend
   npm run dev
   ```

3. Open the UI at `http://FRONTEND_HOST:FRONTEND_PORT` (defaults in `.env.example`). The page requests `BACKEND_PUBLIC_SCHEME://BACKEND_PUBLIC_HOST:BACKEND_PORT/health`.

### Environment variables (root `.env`)

| Variable | Purpose |
|----------|---------|
| `BACKEND_BIND_HOST` | Interface uvicorn binds to (e.g. `0.0.0.0`) |
| `BACKEND_PORT` | API port |
| `BACKEND_PUBLIC_HOST` | Hostname the **browser** uses for API calls |
| `BACKEND_PUBLIC_SCHEME` | `http` or `https` for that URL |
| `FRONTEND_HOST` | Vite dev server host |
| `FRONTEND_PORT` | Vite dev server port |
| `BACKEND_PUBLIC_URL` | Optional full API base URL for **production builds** (overrides the composed URL) |
| `CORS_ALLOWED_ORIGINS` | Optional comma-separated origins for CORS (if unset, defaults to `http://FRONTEND_HOST:FRONTEND_PORT`) |
| `FRONTEND_USE_POLLING` | Set to `1` or `true` if Vite fails with **ENOSPC** (see troubleshooting below) |

### Troubleshooting: `ENOSPC` when running `npm run dev`

On Linux, **Vite** uses file watchers backed by **inotify**. If the system limit is exhausted, Node throws `Error: ENOSPC: System limit for number of file watchers reached`.

**Option A — raise the limit (recommended on your own machine):**

```bash
# Current value (optional)
cat /proc/sys/fs/inotify/max_user_watches

# Apply until reboot
sudo sysctl fs.inotify.max_user_watches=524288

# Persist after reboot
echo 'fs.inotify.max_user_watches=524288' | sudo tee /etc/sysctl.d/99-inotify-watches.conf
sudo sysctl --system
```

**Option B — avoid inotify for this project:** in the root `.env`, set `FRONTEND_USE_POLLING=1`. Vite will poll for changes instead (slightly higher CPU use, no extra inotify watches). Restart `npm run dev` after changing `.env`.

## Production deployment

High-level steps: build the static frontend, run uvicorn bound to localhost behind nginx, terminate TLS on nginx, and proxy API traffic under `/api/`.

### 1. Configure the server environment

On the server, place the project (for example under `/var/www/fastapi-react-boilerplate/`) and create a **`.env`** (or reuse `.env.example` as a checklist). For the layout in `deploy/nginx.example.conf`:

- Uvicorn should listen on **127.0.0.1** (or another loopback address) on the port nginx proxies to (example uses **8000**). Set `BACKEND_BIND_HOST=127.0.0.1` and `BACKEND_PORT=8000` in `.env` on the server.
- Build the SPA with an API base that matches nginx:

  ```bash
  BACKEND_PUBLIC_URL=https://your.domain.example/api npm run build
  ```

  Run this from `frontend/` with the same root `.env` loaded, or export `BACKEND_PUBLIC_URL` for that command only. The UI will call `https://your.domain.example/api/health`.

- If the browser origin differs from the default dev origin (for example you use a separate API subdomain), set `CORS_ALLOWED_ORIGINS` to the exact origins that should call the API, comma-separated.

### 2. Build the frontend

```bash
cd frontend
npm ci
BACKEND_PUBLIC_URL=https://your.domain.example/api npm run build
```

Artifacts are written to `frontend/dist/`. Copy or deploy that directory to the path referenced by nginx `root` (see `deploy/nginx.example.conf`).

### 3. Install backend dependencies on the server

```bash
cd backend
uv sync --no-dev
```

### 4. Run uvicorn (no reload)

Development uses `python -m app` with reload. In production, run uvicorn directly without reload, binding to loopback:

```bash
cd /var/www/fastapi-react-boilerplate/backend
./.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Use **systemd**, **supervisor**, or another process manager to keep this running. Example **systemd** unit (adjust paths and user):

```ini
[Unit]
Description=FastAPI (uvicorn)
After=network.target

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/var/www/fastapi-react-boilerplate/backend
EnvironmentFile=/var/www/fastapi-react-boilerplate/.env
ExecStart=/var/www/fastapi-react-boilerplate/backend/.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Ensure `BACKEND_BIND_HOST` and `BACKEND_PORT` in `.env` match `ExecStart`, or omit `EnvironmentFile` and pass fixed `--host` / `--port` as above.

### 5. Nginx

An example site configuration (TLS, static `dist/`, `/api/` → uvicorn) is in **`deploy/nginx.example.conf`**.

1. Copy it to `/etc/nginx/sites-available/your-site`, edit `server_name`, `root`, certificate paths, and the `upstream` port if needed.
2. Enable the site (symlink into `sites-enabled`), then test and reload:

   ```bash
   sudo nginx -t && sudo systemctl reload nginx
   ```

The example redirects HTTP to HTTPS and maps:

- **`/api/`** → `http://127.0.0.1:8000/` (prefix stripped so `/api/health` hits the FastAPI `/health` route).
- **`/`** → SPA static files with `try_files` fallback to `index.html`.

### Same-origin note

When the SPA and API share the same site (e.g. both under `https://your.domain.example`), the browser treats `/api/...` as the same origin as `/`, so CORS is often unnecessary. You can still set `CORS_ALLOWED_ORIGINS` if you add other frontends or subdomains later.

## Project layout

- **`backend/`** — FastAPI app (`app/main.py`), `uv run python -m app` for development.
- **`frontend/`** — React + Vite; `npm run dev` / `npm run build`.
- **`.env`** (root) — Shared configuration; not committed (use `.env.example` as a template).
- **`deploy/nginx.example.conf`** — Example reverse proxy and static file serving.
