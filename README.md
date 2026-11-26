# Traceforge

**A developer-focused, self-hosted trace explorer.**

Traceforge helps developers understand how a request moves through an application: which operations ran, how long they took, where errors occurred, and how individual spans relate to one another.

> **Current stage:** architecture and telemetry proof of concept. The repository intentionally starts documentation-first. The first implementation milestone is a working OTLP → OpenTelemetry Collector → ClickHouse pipeline, not a mock dashboard.

## Product direction

The first release is **Mini Trace Explorer**, a focused tracing tool rather than a complete observability suite.

### MVP goals

- Receive distributed traces through the OpenTelemetry Protocol (OTLP).
- Store trace spans in ClickHouse.
- Find traces by time range, service, operation, status, and Trace ID.
- Inspect a trace as a parent/child span tree and a waterfall timeline.
- Inspect span attributes, events, and status details.
- Show basic request-volume and latency summaries.
- Run locally with Docker Compose.

### Explicit non-goals for the MVP

- Full logs and metrics products.
- Alerting and incident management.
- AI-generated root-cause analysis.
- Multi-tenant hosted SaaS, billing, and team permissions.
- Kubernetes deployment, Kafka, Redis, or a custom telemetry collector.
- Replacing mature production observability platforms.

## Planned architecture

```mermaid
flowchart TD
  A[Instrumented applications\nNode.js first; other SDKs later] -->|OTLP| B[OpenTelemetry Collector Contrib]
  B --> C[(ClickHouse\ntrace spans)]
  C --> D[Next.js server-side query layer]
  D --> E[Traceforge UI\nTrace list · Waterfall · Span details]
  F[(PostgreSQL\nprojects and configuration)] -. later .-> D
```

- **Next.js + TypeScript:** dashboard, server-side API/query layer, and application logic.
- **OpenTelemetry SDKs:** instrumentation inside the applications being observed.
- **OpenTelemetry Collector Contrib:** receives and forwards telemetry; Traceforge does not implement its own collector.
- **ClickHouse:** telemetry storage and analytical queries.
- **PostgreSQL:** deferred until persistent project/user/configuration management is required.
- **Docker Compose:** local development and demonstration environment.

The ClickHouse exporter in the OpenTelemetry Collector Contrib distribution must be validated in a small proof of concept before the ingestion path is treated as accepted. Its maturity, supported signals, and configuration are version-sensitive.

## Getting started

The repository is currently a planning baseline. Start with:

1. [`docs/product/vision.md`](docs/product/vision.md)
2. [`docs/product/mvp-scope.md`](docs/product/mvp-scope.md)
3. [`docs/architecture/TAS.md`](docs/architecture/TAS.md)
4. [`docs/roadmap.md`](docs/roadmap.md)

Then complete the telemetry proof of concept described in [`docs/data/clickhouse-poc.md`](docs/data/clickhouse-poc.md).

## Documentation map

| Document | Purpose |
|---|---|
| `docs/product/vision.md` | Product purpose and intended users |
| `docs/product/mvp-scope.md` | First-release boundaries and acceptance criteria |
| `docs/architecture/TAS.md` | Technical architecture specification |
| `docs/architecture/decisions/` | Architecture Decision Records (ADRs) |
| `docs/data/span-model.md` | Trace and Span concepts used by the product |
| `docs/data/clickhouse-poc.md` | First technical validation experiment |
| `docs/api/query-api-draft.md` | Initial read API contract draft |
| `docs/diagrams/` | Mermaid architecture and flow diagrams |
| `docs/roadmap.md` | Milestones and completion gates |

## Principles

1. **Instrument standards, own the experience.** Use OpenTelemetry for telemetry generation and transport; build Traceforge's query, reconstruction, and exploration experience.
2. **One real vertical slice at a time.** A working end-to-end pipeline is more valuable than disconnected screens.
3. **Keep the architecture small.** Start as a modular monolith. Split services only when a measured constraint justifies it.
4. **Make data handling safe.** Do not collect secrets or personal data by default. Treat telemetry attributes as potentially sensitive.
5. **Validate assumptions.** Keep proposed decisions visible until a proof of concept confirms them.

## Status

Early design. No production-readiness or compatibility guarantees yet.

## License

License: not yet selected. Do not assume this repository is open for redistribution until a license is added.
