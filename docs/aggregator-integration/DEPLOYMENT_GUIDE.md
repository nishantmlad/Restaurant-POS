# Vetron POS — Aggregator Deployment Guide

1. Set `AGGREGATOR_ENCRYPTION_KEY` (32+ random chars) in `apps/backend/.env`.
2. Ensure PostgreSQL schema is synced (`prisma db push` / `prisma migrate deploy`) and `prisma generate` has run.
3. Serve the backend over **HTTPS** in production so partner webhooks and OAuth/API calls are encrypted in transit.
4. Configure `CORS_ORIGIN` and `COOKIE_SECURE=true` for production.
