# ADR-0002: Use OpenTelemetry and OTLP for Trace Ingestion

- **Status:** Accepted direction
- **Date:** 2026-11-26

## Context

Traceforge must integrate with applications written in different languages and frameworks without requiring a proprietary instrumentation API.

## Decision

Use OpenTelemetry SDKs and instrumentation libraries in source applications, and OTLP as the ingestion protocol. Use OpenTelemetry Collector Contrib as the initial receiver and forwarding component.

## Consequences

### Positive
- Standard instrumentation ecosystem across Node.js, Python, Go, and other languages.
- Automatic instrumentation is available for many common frameworks and libraries.
- Manual spans remain available for business-specific operations.

### Trade-offs
- Automatic instrumentation coverage varies by library and version.
- Custom business logic still requires manual spans.
- Collector configuration and exporter maturity must be validated.

## Revisit when

The selected Collector/exporter path cannot preserve required trace data or becomes unsuitable for the MVP.
