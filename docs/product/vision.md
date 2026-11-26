# Traceforge — Product Vision

## One-sentence definition

Traceforge is a developer-focused, self-hosted trace explorer that makes it easier to inspect the path, timing, and errors of a request across application components.

## Problem

When an application request crosses several handlers, database calls, and downstream services, ordinary application logs can make it difficult to reconstruct the complete request path. Developers need a coherent view of the operations involved, their parent/child relationships, timing, and failures.

## Intended users

- Individual developers building and debugging web applications.
- Small engineering teams that want local control over telemetry.
- Developers learning distributed tracing and observability through a working tool.

## Core value

Given a Trace ID (or a filter such as service, operation, time range, and error status), a developer can quickly answer:

- Which operations belong to this request?
- Which operation consumed the most time?
- Where did an error occur?
- How are the operations related?
- What attributes and events were recorded for a span?

## Product positioning

**A focused, self-hosted distributed tracing explorer**, not a general-purpose replacement for Datadog, Grafana, Jaeger, Tempo, or SigNoz.

The first release deliberately focuses on traces. Logs, metrics, alerting, profiling, and automated diagnosis are future directions, not MVP promises.

## Product principles

- Useful with one local application; expandable to multiple services.
- Standards-based ingestion using OpenTelemetry and OTLP.
- Readable trace details with a reliable span tree and waterfall.
- Local-first development and transparent data ownership.
- Evidence before automated conclusions: show the spans and timings that support any diagnostic hint.
