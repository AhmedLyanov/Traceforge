# ADR-0003: Use ClickHouse for Trace Storage

- **Status:** Proposed pending ingestion proof of concept
- **Date:** 2026-11-26

## Context

Traceforge needs to query spans by Trace ID, time range, service, operation, status, and attributes, and calculate latency summaries.

## Decision

Evaluate ClickHouse as the primary store for telemetry spans. Prefer the schema supported by the selected OpenTelemetry Collector ClickHouse exporter for the initial prototype.

## Consequences

### Potential benefits
- Column-oriented analytical queries.
- Efficient filtering and aggregation over large event-like datasets.
- Separation of telemetry storage from product metadata.

### Trade-offs
- Additional database concepts and schema management.
- Query performance depends on table ordering, partitioning, and workload.
- Collector exporter support and schema must be validated before final acceptance.

## Validation required

Run the telemetry proof of concept described in `docs/data/clickhouse-poc.md`. Do not mark this ADR Accepted until the exact Collector version, configuration, schema, and basic trace query have been verified.
