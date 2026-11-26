# Telemetry Proof of Concept: OTLP to ClickHouse

## Goal

Validate the riskiest early assumption: a pinned OpenTelemetry Collector Contrib image can receive OTLP traces and export them into ClickHouse with the fields Traceforge needs.

## Smallest useful test

- One Node.js HTTP service instrumented with OpenTelemetry.
- One OpenTelemetry Collector Contrib container.
- One ClickHouse container.
- One request that creates a root server span and at least two child spans.
- One failed span and several custom attributes/events.

## Validation steps

1. Pin a specific Collector Contrib image version.
2. Read the ClickHouse exporter documentation for that exact version.
3. Configure an OTLP receiver (HTTP and/or gRPC) and ClickHouse exporter for traces only.
4. Configure batching and any required resource/attribute processors only after understanding their effects.
5. Start the stack using Docker Compose.
6. Send the test request to the demo service.
7. Inspect ClickHouse tables and column types created by the exporter.
8. Query all spans by Trace ID.
9. Verify Trace ID, Span ID, Parent Span ID, service name, operation name, start/end timestamps, status, attributes, and events.
10. Restart the Collector and repeat to observe retry/duplicate behavior.

## Pass criteria

- All expected spans are queryable by Trace ID.
- Parent identifiers are preserved.
- Timestamps and duration semantics are understood.
- Error status and attributes survive export.
- The exact Collector image and configuration are reproducible.

## Record the result

After the test, update:

- ADR-0003 to Accepted or Rejected.
- `span-model.md` with the actual exported schema mapping.
- `TAS.md` with the validated ingestion details.
- The Collector configuration and Docker Compose file.

## Important

Do not finalize production ClickHouse table partitioning, TTL, ordering keys, or custom materialized views before observing the real ingestion schema and testing representative queries. Start with the exporter-supported schema and a small dataset.
