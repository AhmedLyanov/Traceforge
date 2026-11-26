# Trace and Span Model

## Principle

Traceforge follows the OpenTelemetry trace data model. The application may define display-oriented view models, but must preserve the source identifiers and semantics.

## Trace

A Trace represents the end-to-end path of one logical operation across one or more services. It is identified by a Trace ID.

## Span

A Span represents one operation within a trace. Important source fields include:

| Field | Meaning |
|---|---|
| `TraceId` | Trace identifier shared by spans in the trace |
| `SpanId` | Identifier of this span |
| `ParentSpanId` | Parent span identifier; empty for a root span |
| `Name` | Operation name |
| `Kind` | Span kind (internal, server, client, producer, consumer) |
| `StartTimeUnixNano` | Start timestamp |
| `EndTimeUnixNano` | End timestamp |
| `StatusCode` | Span status |
| `StatusMessage` | Optional status detail |
| `Attributes` | Key/value attributes |
| `Events` | Timestamped events associated with the span |
| `Resource` | Resource attributes identifying the emitting service/process |

Exact ClickHouse column names and types must be taken from the schema produced by the pinned exporter, not guessed from this conceptual model.

## Derived fields

- Duration = end timestamp minus start timestamp.
- Service name is derived from resource attributes, commonly `service.name`.
- Error state is derived from the OpenTelemetry status and available exception/event attributes.
- Tree depth and display order are computed by the Traceforge reconstruction layer.

## Reconstruction rules

1. Group spans by Trace ID.
2. Index spans by Span ID.
3. Resolve parent references within the trace.
4. Identify root spans (no parent) where present.
5. Preserve spans whose parent is missing and display them as orphaned/incomplete rather than dropping them.
6. Do not assume spans arrive in parent-before-child order.
7. Detect invalid cycles defensively; a malformed hierarchy must not crash the UI.
8. Preserve actual start/end times. Child intervals may overlap; do not sum child durations to infer parent duration.
9. Represent a trace as partial when data appears incomplete.

## Time handling

Use source timestamps at nanosecond precision when available. Avoid converting to JavaScript `Date` until presentation, because JavaScript Date has millisecond precision. Use a safe integer/string representation or a suitable high-precision numeric strategy for calculations.

## Privacy

Attributes, events, resource attributes, and exception messages can contain sensitive data. The product must not assume they are safe to display or persist without filtering and configuration.
