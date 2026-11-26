# Query API — Draft Contract

These are proposed endpoints. Exact response fields should be finalized only after the ClickHouse proof of concept confirms the exported schema.

## `GET /api/traces`

List trace summaries for a bounded time range.

Proposed query parameters:

- `from` — inclusive start timestamp.
- `to` — exclusive end timestamp.
- `service` — optional service name.
- `operation` — optional operation name.
- `status` — optional status filter (`ok`, `error`, `unset`).
- `minDurationMs` — optional lower duration bound.
- `limit` — bounded page size.
- `cursor` — opaque pagination cursor, if cursor pagination is implemented.

## `GET /api/traces/{traceId}`

Return spans for one Trace ID, ordered or grouped for reconstruction. The server must preserve source IDs and timestamps. The UI receives a clear indication when parents or spans are missing.

## `GET /api/services`

List observed service names and basic counts for a bounded time window.

## `GET /api/overview`

Return trace volume, error count/rate, and latency summaries for a bounded time window. Every metric must define its aggregation unit and denominator.

## Contract rules

- Validate all identifiers and query parameters.
- Enforce a maximum time range and result limit.
- Do not expose ClickHouse credentials or direct database access to browsers.
- Use stable error response shapes.
- Avoid unbounded queries.
- Never silently treat missing telemetry as a successful complete trace.
