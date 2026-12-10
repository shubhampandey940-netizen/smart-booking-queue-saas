# Smart Booking & Live Queue SaaS Portal

A universal, mobile-first **Website + QR Code Booking & Live Queue SaaS Portal** built for **any local service business** (Dental & Medical Clinics, Coaching & Tuition Centers, Salons & Wellness Studios, Fitness Gyms, Repair Shops, Consultants, etc.).

## Tech Stack
- **Backend**: Python FastAPI, SQLAlchemy ORM, PostgreSQL (`DATABASE_URL`) or local SQLite (`backend/app.db`)
- **Frontend**: React 18, Vite, Tailwind CSS, Lucide Icons, Recharts, QRCode.react
- **Tests**: Pytest + FastAPI TestClient (`backend/tests/test_api.py`)

## Quick Start (Windows Local)
Double-click or run:
```bat
start_app.bat
```

### URLs
- **Public Mobile Booking Portal**: `http://localhost:5173/`
- **Live Queue TV / Mobile Board**: `http://localhost:5173/queue-display`
- **Admin & Reception Login**: `http://localhost:5173/admin/login`
  - **1-Click Demo Login**: `admin@smartqueue.in` / `admin123`
- **FastAPI OpenAPI Docs**: `http://127.0.0.1:8000/docs`

## Cloud Hosting Readiness (Render + Netlify + PostgreSQL)

### 1. Backend on Render (Web Service + PostgreSQL)
- **Root Directory**: `backend`
- **Build Command**: `pip install -r requirements.txt`
- **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Environment Variables**:
  - `DATABASE_URL`: Render PostgreSQL External/Internal URL (automatically normalized from `postgres://` to `postgresql://`)
  - `ALLOWED_ORIGINS`: Your Netlify site URL (e.g., `https://your-site.netlify.app`), or `*`
  - `SMARTQUEUE_SECRET_KEY`: Random strong secret string for admin JWT auth

### 2. Frontend on Netlify (Static Site)
- **Base Directory**: `frontend`
- **Build Command**: `npm run build`
- **Publish Directory**: `frontend/dist`
- **SPA Redirects**: `frontend/public/_redirects` (`/* /index.html 200`) is automatically included in `dist/`.
- **Environment Variables**:
  - `VITE_API_BASE_URL`: Your Render backend URL (e.g., `https://smartqueue-api.onrender.com`)

## Running Backend Tests
```bat
.\backend\.venv\Scripts\python.exe -m pytest backend\tests\test_api.py -v
```
