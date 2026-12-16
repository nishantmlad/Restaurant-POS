# Vetron POS — Aggregator Database Schema

Added 21 tables in `apps/backend/prisma/schema.prisma` (applied via `prisma db push`):
- `aggregator_platforms`, `aggregator_providers`, `aggregator_connections`, `aggregator_credentials`, `aggregator_outlet_mappings`
- `aggregator_menu_versions`, `aggregator_category_mappings`, `aggregator_item_mappings`, `aggregator_variant_mappings`, `aggregator_modifier_mappings`, `aggregator_item_prices`, `aggregator_item_availability`
- `aggregator_orders`, `aggregator_order_items`, `aggregator_order_events`, `aggregator_webhook_events`, `aggregator_sync_jobs`, `aggregator_api_logs`, `aggregator_idempotency_keys`, `aggregator_reconciliation_records`, `aggregator_audit_logs`
- Extended `OrderChannel` enum with `SWIGGY`, `ZOMATO`, `URBANPIPER`.
