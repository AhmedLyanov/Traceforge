# ADR-0001: Start with a Modular Monolith

- **Status:** Accepted for MVP
- **Date:** 2026-11-26

## Context

Traceforge is an independent portfolio project with a deliberately narrow first release. Multiple independently deployed services would add operational complexity before there is a demonstrated need.

## Decision

Build the product application as a Next.js modular monolith. Keep logical boundaries between query, reconstruction, service catalog, and UI modules. Treat OpenTelemetry Collector and ClickHouse as infrastructure dependencies, not as custom microservices authored by Traceforge.

## Consequences

### Positive
- One application to develop, test, and deploy.
- Shared TypeScript types and simpler local development.
- Easier end-to-end debugging.

### Trade-offs
- Application modules scale and deploy together.
- Boundaries must be enforced through code organization and tests.

## Revisit when

A measured workload or a clear ownership/scaling requirement justifies extracting a module into a separate service.
