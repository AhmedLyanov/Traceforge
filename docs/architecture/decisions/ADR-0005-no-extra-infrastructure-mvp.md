# ADR-0005: Avoid Additional Infrastructure in the MVP

- **Status:** Accepted for MVP
- **Date:** 2026-11-26

## Context

The project is developed independently. Each additional technology increases setup, debugging, and maintenance effort.

## Decision

Do not introduce Go services, Redis, Kafka, RabbitMQ, Kubernetes, or a custom Collector in the MVP. Use TypeScript/Next.js for product logic, OpenTelemetry Collector for telemetry receiving/forwarding, ClickHouse for trace storage, and Docker Compose for local orchestration.

## Consequences

- Less operational overhead and fewer technologies to learn simultaneously.
- The MVP may not meet high-volume production requirements.
- Future scaling decisions must be supported by measurements, not assumptions.
