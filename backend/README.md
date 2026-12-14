This directory is the FastAPI API service. It serves API endpoints and uploaded/static image assets, not the React frontend.

Run from this directory: `pip install -r requirements.txt`, configure `.env` from `.env.example`, `alembic upgrade head`, then `uvicorn main:app --reload --host 0.0.0.0 --port 8000`.

Set `FRONTEND_URL` to the frontend origin for CORS and password-reset links. Run and deploy the React app separately from `frontend/`; set its `VITE_API_URL` to this service's public base URL.
