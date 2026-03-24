"""Run the API with host/port from the repository root `.env` file."""

from __future__ import annotations

from pathlib import Path

import uvicorn

from app.main import BACKEND_BIND_HOST, BACKEND_PORT


def main() -> None:
    app_dir = Path(__file__).resolve().parent
    uvicorn.run(
        "app.main:app",
        host=BACKEND_BIND_HOST,
        port=BACKEND_PORT,
        reload=True,
        reload_dirs=[str(app_dir)],
    )


if __name__ == "__main__":
    main()
