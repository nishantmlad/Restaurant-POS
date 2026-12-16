# Vetron POS — Aggregator Integration Architecture

- **Unified Adapter Pattern:** `SwiggyAdapter`, `ZomatoAdapter`, and `UrbanPiperAdapter` implement `AggregatorAdapter`.
- **Single Order Pipeline:** Incoming webhook orders are normalized and persisted into Vetron POS `Order` (`type: DELIVERY`, `channel: SWIGGY | ZOMATO | URBANPIPER`) and `AggregatorOrder`, emitting `order.created` to KDS via `RealtimeGateway`.
- **Independent Controls:** Swiggy and Zomato connections have independent `isEnabled` toggles, credentials, and `AggregatorConnectionStatus` (`DISABLED`, `CONFIGURED`, `CONNECTED`, `ERROR`).
