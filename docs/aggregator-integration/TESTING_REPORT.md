# Vetron POS — Aggregator Testing Report

Automated Jest tests in `apps/backend/src/modules/aggregators/aggregators.service.spec.ts` verify:
- AES-256-GCM credential encryption, decryption, and `maskSecret()`
- `SwiggyAdapter`, `ZomatoAdapter`, and `UrbanPiperAdapter` order normalization and missing-credential handling
- Tenant isolation (`NotFoundException` for cross-tenant connection access)
- Webhook signature rejection (`UnauthorizedException` on missing/invalid signature)
- Duplicate webhook idempotency (`duplicate: true`)
