# Traceforge — Technical Architecture Specification (TAS)

- **Document status:** Draft baseline
- **Version:** 0.1
- **Product release:** Mini Trace Explorer MVP
- **Last reviewed:** 2026-11-26

## 1. Purpose

This document defines the initial technical architecture for Traceforge. It records component responsibilities, trust boundaries, data movement, and decisions that must be validated before implementation is treated as stable.

This is a living specification. Update it when a validated architectural decision changes; record material changes in an ADR.

## 2. Product boundary

Traceforge is a trace exploration application. It consumes telemetry produced by instrumented applications and exposes a developer interface for searching and inspecting distributed traces.

Traceforge does not instrument application business logic automatically by magic. Application owners add an OpenTelemetry SDK/auto-instrumentation package and configure it to export telemetry using OTLP. Some framework/library operations can be captured automatically; custom business operations require manual spans.

## 3. MVP quality goals

- **Correctness:** trace identity and parent/child relationships must be preserved.
- **Usability:** a developer can find and inspect a trace without querying ClickHouse manually.
- **Local reproducibility:** the MVP can run on a developer machine using Docker Compose.
- **Maintainability:** a modular monolith with explicit module boundaries.
- **Safety:** telemetry is untrusted and may contain secrets or personal data; do not expose database credentials to browsers.
- **Honesty:** incomplete telemetry must be presented as incomplete, not silently interpreted as a complete trace.

## 4. Technology baseline

| Concern | Initial choice | Status |
|---|---|---|
| Dashboard and server API | Next.js App Router + TypeScript | Proposed |
| UI | Tailwind CSS + shadcn/ui | Proposed |
| Telemetry data model | OpenTelemetry Trace data model | Accepted direction |
| Wire protocol | OTLP | Accepted direction |
| Collector | OpenTelemetry Collector Contrib | Proposed; pin version |
| Trace storage | ClickHouse | Proposed; validate exporter and schema |
| Metadata storage | PostgreSQL | Deferred until persistent metadata is needed |
| ORM | Prisma for PostgreSQL only | Deferred |
| Charts | Apache ECharts | Proposed |
| Deployment | Docker Compose | Proposed |
| Tests | Vitest + Playwright | Proposed |

No Go service, Redis, Kafka, Kubernetes, or custom Collector is required for the MVP.

## 5. Logical architecture

### 5.1 Instrumented application

An application integrates an OpenTelemetry SDK and relevant automatic instrumentation. It exports trace data over OTLP. Custom spans are optional and are added by the application when deeper business-level visibility is required.

### 5.2 OpenTelemetry Collector

The Collector receives OTLP, applies only explicitly configured processors (for example, batch and resource/attribute filtering), and exports spans to ClickHouse. The Collector is an external infrastructure component, not code owned by Traceforge.

The ClickHouse exporter in Collector Contrib is a compatibility and maturity risk to validate. Pin the image version and test the exact configuration. Do not assume support for traces, metrics, and logs is equally mature. The MVP only requires traces.

### 5.3 ClickHouse

ClickHouse stores telemetry spans and supports time-bounded filtering and analytical queries. The initial implementation should use the schema created/documented by the selected exporter where practical. Avoid duplicating or transforming source fields until the ingestion proof of concept confirms the actual schema and semantics.

### 5.4 Next.js application

Next.js is a modular monolith containing:

- Dashboard pages and UI components.
- Server-side query modules for ClickHouse.
- Trace reconstruction and presentation transformations.
- Input validation and API route handlers.

The browser never connects directly to ClickHouse. All queries pass through server-side code.

### 5.5 PostgreSQL (later)

PostgreSQL will store product metadata such as projects, connection configuration, saved filters, and eventually users/API credentials. It is not the source of truth for telemetry spans.

## 6. Module boundaries inside Next.js

Initial logical modules:

- `trace-query`: validated filters and ClickHouse read queries.
- `trace-reconstruction`: ordering spans, resolving parent relationships, detecting missing parents/cycles, and preparing a tree.
- `waterfall`: converts start/end timestamps into timeline rows and offsets.
- `service-catalog`: derives observed services and basic statistics.
- `project-config`: future persistent project configuration (PostgreSQL-backed).
- `shared/telemetry`: common OpenTelemetry-related types and safe display helpers.

UI modules consume typed server responses. UI components must not contain ClickHouse SQL or database credentials.

## 7. Data flow

1. A request enters an instrumented application.
2. The OpenTelemetry SDK creates or continues a trace and records spans.
3. The SDK exports spans to the Collector over OTLP.
4. The Collector receives and batches telemetry, then exports it to ClickHouse.
5. A developer opens Traceforge and selects a time range or Trace ID.
6. Next.js server-side query modules read the relevant spans from ClickHouse.
7. The reconstruction module resolves parent/child relationships and marks incomplete data.
8. The UI renders the trace list, span tree, waterfall, and span details.

## 8. Trace and Span semantics

Use OpenTelemetry identifiers and semantics. Do not invent a proprietary Trace ID or Span ID format. Treat Trace ID and Span ID as opaque identifiers. Preserve parent relationships, span kind, timestamps, status, attributes, events, and resource attributes where available.

A trace may be incomplete: spans can be missing, sampled out, delayed, or received out of order. A missing parent must not cause the entire trace to fail rendering.

## 9. API boundary (draft)

Initial read endpoints:

- `GET /api/traces` — list trace summaries within a bounded time window.
- `GET /api/traces/{traceId}` — retrieve spans for a trace.
- `GET /api/services` — list observed services and basic counts.
- `GET /api/overview` — aggregated counts and latency summaries.

All endpoints must validate query parameters, enforce bounded time ranges and result limits, and return stable typed response shapes. Exact request/response schemas are defined after the ClickHouse proof of concept.

## 10. Security and privacy

- Never send ClickHouse credentials to the browser.
- Bind database services to localhost in the local development setup unless external access is explicitly required.
- Treat telemetry attributes, event fields, exception messages, and resource attributes as untrusted and potentially sensitive.
- Provide Collector-side filtering/redaction guidance and avoid logging secrets.
- Do not include credentials or API secrets in span attributes.
- If remote ingestion is added later, require authentication, project isolation, quotas, payload limits, and abuse protection before exposing it publicly.

## 11. Reliability and performance constraints

- Bound trace-list queries by time range and result count.
- Avoid loading unbounded trace payloads into memory.
- Query by Trace ID and time range where possible.
- Handle out-of-order spans and missing parents.
- Keep reconstruction pure and independently testable.
- Establish realistic local test datasets before optimizing.
- Do not claim exactly-once telemetry delivery; ingestion and export may be retried or lose data depending on configuration.

## 12. Observability of Traceforge itself

Traceforge should log its own operational errors and may later be instrumented with OpenTelemetry. Avoid recursively sending Traceforge telemetry into itself during early development; use console/log output or a separate local backend until the product is stable.

## 13. Validation gates

Before implementation proceeds beyond the ingestion prototype:

- Confirm the selected Collector image contains the required ClickHouse exporter.
- Confirm the exporter accepts the selected OTLP protocol and configuration.
- Confirm the resulting ClickHouse schema and field types.
- Send a trace with a root and multiple child spans.
- Query that trace by Trace ID and verify all identifiers/timestamps.
- Test error status, attributes, events, and out-of-order arrival if reproducible.

Only then finalize the ClickHouse schema documentation and exact query API contracts.

## 14. Open questions

- Which Collector Contrib version and exporter configuration will be pinned?
- Does the selected exporter support the exact attribute/event fields required by the UI?
- What is the best trace-list summary query for the actual exported schema?
- How will duplicate spans be treated if an exporter retries?
- What local retention and storage-volume defaults are reasonable?
- When should PostgreSQL metadata and project management be introduced?
