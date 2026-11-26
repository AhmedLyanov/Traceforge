# Traceforge Roadmap

## Phase 0 — Foundation and validation

- [ ] Review Vision, MVP Scope, and TAS.
- [ ] Pin the Collector Contrib version for the experiment.
- [ ] Validate OTLP → Collector → ClickHouse.
- [ ] Inspect and document the real exported schema.
- [ ] Record findings in ADR-0003.

**Exit gate:** a test trace with multiple spans can be queried from ClickHouse by Trace ID.

## Phase 1 — Instrumented demo service

- [ ] Create a small Node.js service.
- [ ] Add automatic HTTP instrumentation.
- [ ] Add manual spans for two business operations.
- [ ] Create success, slow, and failure scenarios.

**Exit gate:** reproducible traces include parent/child spans, timings, attributes, and an error example.

## Phase 2 — Query layer

- [ ] Connect Next.js server code to ClickHouse.
- [ ] Implement bounded trace list queries.
- [ ] Implement lookup by Trace ID.
- [ ] Add schema mapping and validation.
- [ ] Test query behavior and pagination.

**Exit gate:** API returns consistent trace results from real telemetry.

## Phase 3 — Trace Explorer interface

- [ ] Overview summary.
- [ ] Trace list and filters.
- [ ] Trace detail page.
- [ ] Span tree.
- [ ] Waterfall timeline.
- [ ] Span attributes, events, and error details.

**Exit gate:** a developer can investigate the demo scenarios entirely through the UI.

## Phase 4 — Hardening

- [ ] Test missing parents and out-of-order spans.
- [ ] Test overlapping spans and high-precision timestamps.
- [ ] Add sensible query limits and empty states.
- [ ] Add privacy guidance and configurable redaction.
- [ ] Add Playwright end-to-end tests.
- [ ] Document limitations and local deployment.

**Exit gate:** reproducible local release with documented tests and known limitations.

## Later directions (not MVP commitments)

- Multiple services and Service Map.
- PostgreSQL-backed project configuration.
- Additional SDK examples (Python, Go).
- Metrics and logs exploration.
- Regression detection and alerting.
- Incident investigation and evidence-backed diagnostic hints.
- Remote/multi-tenant ingestion with authentication and quotas.
