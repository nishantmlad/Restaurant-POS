# Vetron POS — Aggregator Integration Security

- **Encryption at Rest:** All credentials (`clientId`, `clientSecret`, `apiKey`, `accessToken`, `refreshToken`, `webhookSecret`) are encrypted with AES-256-GCM (`AGGREGATOR_ENCRYPTION_KEY` / `JWT_SECRET`) in `aggregator_credentials`.
- **Secret Masking:** API responses never return raw secrets; only masked previews (`••••••••<last4>`) are returned.
- **Webhook Security:** `POST /api/v1/aggregators/webhooks/:provider/:webhookToken` enforces HMAC-SHA256 signature verification (`timingSafeEqual`) and `AggregatorIdempotencyKey` deduplication.
- **Tenant Isolation:** Every query scopes by `restaurantId` from the authenticated `SessionUser`.
