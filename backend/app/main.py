"""Main FastAPI application entry point."""

import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import SessionLocal, init_db
from .routers import admin, public, webhooks
from .seed import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="Smart Booking & Live Queue SaaS API",
    description="REST API & External Webhook for Clinic, Coaching, Salon & Any Service Business.",
    version="1.1.0",
    lifespan=lifespan,
)

raw_origins = os.environ.get("ALLOWED_ORIGINS", "*").strip()
if raw_origins == "*" or not raw_origins:
    cors_origins = ["*"]
    allow_creds = False
else:
    cors_origins = [o.strip() for o in raw_origins.split(",") if o.strip()]
    allow_creds = True

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=allow_creds,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(public.router)
app.include_router(admin.router)
app.include_router(webhooks.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "smartqueue-backend"}
