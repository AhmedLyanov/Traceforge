# ADR-0004: Defer PostgreSQL Until Persistent Product Metadata Is Needed

- **Status:** Accepted for initial PoC
- **Date:** 2026-11-26

## Context

The first milestone needs to prove telemetry ingestion and trace retrieval. It does not yet require multi-user accounts, saved project settings, or persistent team configuration.

## Decision

Do not introduce PostgreSQL in the first ingestion proof of concept. Add PostgreSQL (with Prisma if useful) when project metadata, saved configuration, users, or access management becomes part of the implemented product.

## Consequences

### Positive
- Smaller local stack for the first experiment.
- Focus remains on the hardest initial uncertainty: OTLP ingestion into ClickHouse.

### Trade-offs
- The first prototype will have limited project-management capabilities.
- A later migration will be needed when persistent metadata is introduced.
