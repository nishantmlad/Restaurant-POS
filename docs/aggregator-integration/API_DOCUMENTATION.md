# Vetron POS — Aggregator API Documentation

Admin routes (`@Auth('settings.manage')`):
- `GET /api/v1/aggregators` — Overview & today's stats
- `GET /api/v1/aggregators/connections` — List connections (secrets masked)
- `POST /api/v1/aggregators/connections` — Save/update connection & outlet mappings
- `POST /api/v1/aggregators/connections/:id/test` — Test provider connection
- `POST /api/v1/aggregators/connections/:id/enable` | `disable` | `disconnect`
- `POST /api/v1/aggregators/menu/sync` & `GET /api/v1/aggregators/menu/sync-logs`
- `GET /api/v1/aggregators/orders`, `GET /api/v1/aggregators/orders/:id`, `POST .../accept`, `POST .../reject`
- `GET /api/v1/aggregators/reconciliation`, `GET /api/v1/aggregators/logs`

Public webhook route (HMAC-SHA256 verified):
- `POST /api/v1/aggregators/webhooks/:provider/:webhookToken`
