# Mini Trace Explorer — MVP Scope

## MVP objective

Deliver one reliable end-to-end workflow: instrument a sample Node.js service, send traces through an OpenTelemetry Collector, persist spans in ClickHouse, and inspect a trace in the Traceforge UI.

## In scope

### Ingestion and storage

- OTLP trace ingestion through OpenTelemetry Collector Contrib.
- Initial support for a local Node.js demo service.
- ClickHouse as the source of truth for trace-span data.
- Bounded local retention suitable for development.
- Explicit documentation of supported Collector/exporter versions.

### Trace discovery

- List recent traces.
- Filter by time range, service name, operation name, and status.
- Search by exact Trace ID.
- Show trace start time, duration, service/operation, and error state.

### Trace details

- Load all spans for a selected Trace ID.
- Reconstruct the parent/child hierarchy.
- Render a waterfall using each span's start and end timestamps.
- Display span attributes, events, status, and identifiers.
- Handle missing parents and out-of-order spans without crashing.

### Basic overview

- Trace count in a selected time window.
- Error count/rate where data allows a correct denominator.
- Latency percentiles (P50/P95/P99) with a clearly documented aggregation definition.
- Slowest traces or operations in the selected window.

### Local operation

- Docker Compose for ClickHouse and Collector.
- Clear setup instructions and a reproducible demo scenario.
- Automated tests for trace reconstruction and query transformations.

## Out of scope

- Logs Explorer and Metrics Explorer.
- Alert rules, notifications, and on-call workflows.
- AI-assisted root-cause analysis.
- Profiling and memory-leak detection.
- Multi-tenant hosted service, billing, SSO, and team RBAC.
- Kubernetes, Kafka, Redis, and a custom collector.
- High-availability deployment and production-scale guarantees.
- Arbitrary query builder or full SQL console.

## Acceptance criteria

The MVP is considered usable when:

1. A developer can start the local stack using documented commands.
2. The demo application emits traces through OTLP.
3. The Collector successfully exports traces to ClickHouse using a pinned, tested configuration.
4. Traceforge can list traces from ClickHouse and retrieve one by Trace ID.
5. The detail view reconstructs a deterministic span tree for valid parent relationships.
6. The waterfall positions spans based on their actual start/end times, including overlapping spans.
7. Errors and span attributes/events are visible.
8. Automated tests cover missing parents, out-of-order input, overlapping spans, empty traces, and malformed identifiers.
9. The README clearly states limitations and how to reproduce the demo.

## Deferred decisions

- Whether metadata persistence is needed for the initial local release. PostgreSQL is expected when project configuration and saved settings become persistent.
- Whether ClickHouse's Collector exporter remains the best ingestion path after the proof of concept.
- Whether the first trace list is grouped from root spans or from a separate trace-summary query/model.
