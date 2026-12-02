# Traceforge

Traceforge is a self-hosted, single-tenant OpenTelemetry trace explorer for
developers. Instrumented applications send OTLP traces to an OpenTelemetry
Collector; the Collector stores spans in ClickHouse; the Next.js application
provides trace, service, and error exploration.

Traceforge is an observability system, not a reverse proxy. Application HTTP
traffic never passes through Traceforge.

## Current MVP

- OTLP trace ingestion through OpenTelemetry Collector Contrib.
- ClickHouse-backed Trace Explorer with search, filters, pagination, and
  health-check exclusion by default.
- Trace details with span hierarchy, waterfall timing, attributes, resources,
  status and exception events.
- Services Explorer with live telemetry-derived counts and recent traces.
- Error Intelligence grouped by exception, error span, and failed HTTP status.
- Node.js demo service and automated processing/validation tests.

This is a self-hosted single-tenant MVP, not a hardened public service. See
[deployment and security limits](#deployment-and-security) before exposing any
endpoint.

## Architecture

```text
Instrumented app --OTLP--> OTel Collector --traces--> ClickHouse
                                                      ^
                                                      |
                               Next.js UI/API --------+
```

The local Compose stack contains ClickHouse, the OpenTelemetry Collector, and
the demo Node.js service. Next.js runs separately during development, or as an
optional Compose service for a packaged self-hosted deployment.

## Requirements

- Docker Compose v2 for the telemetry stack.
- Node.js 26 and npm for web development and the demo service.

## Run locally

1. Configure the local ClickHouse credentials:

   ```sh
   cp .env.example .env
   ```

   Change the example password before use. The `.env` file is ignored by git.

2. Start ClickHouse, Collector, and demo app:

   ```sh
   docker compose up -d --build
   ```

3. Configure the Next.js ClickHouse connection:

   ```sh
   cp apps/web/.env.example apps/web/.env.local
   ```

   Set the same `CLICKHOUSE_USER` and `CLICKHOUSE_PASSWORD` values used in the
   root `.env`. For a local web process, `CLICKHOUSE_URL` should remain
   `http://localhost:8123`.

4. Start the dashboard on port 3001:

   ```sh
   cd apps/web
   npm ci
   npm run dev -- --port 3001
   ```

   Open [http://localhost:3001](http://localhost:3001). The demo service listens
   on port 3000; ClickHouse HTTP listens on 8123; OTLP HTTP and gRPC listen on
   4318 and 4317.

5. Generate sample traces:

   ```sh
   curl http://localhost:3000/demo/workflow
   curl http://localhost:3000/demo/slow
   curl http://localhost:3000/demo/error
   ```

   Find traces at `/traces`, services at `/services`, and error groups at
   `/errors`.

## External Node.js application

Read [the Node.js integration guide](docs/integrations/nodejs.md) for SDK
packages, initialization order, auto-instrumentation, manual spans, context
propagation, and Docker networking.

For an application running directly on the same host as the local stack, the
OTLP/HTTP traces endpoint is:

```text
http://localhost:4318/v1/traces
```

For an application container on the same Compose network, use:

```text
http://otel-collector:4318/v1/traces
```

## Deployment and security

- Compose publishes ClickHouse, Collector, demo, and optional web ports only on
  `127.0.0.1`. Do not change these bindings to public interfaces as-is.
- The Collector receiver has no ingestion authentication or TLS. It is suitable
  only for local development or a trusted private network.
- Remote ingestion requires a separately configured TLS-terminating gateway
  with authentication, endpoint restrictions, request-size limits, rate
  controls, and credential rotation. Traceforge does not implement or verify
  that gateway.
- Do not expose ClickHouse HTTP or native ports publicly.
- There is no project/token management, tenant isolation, retention policy, or
  telemetry quota. Treat the deployment and its data as a single trusted
  tenant; configure storage retention and backups outside the MVP.
- Telemetry can contain secrets and personal data. Attribute and message
  redaction is best-effort, not a substitute for minimizing sensitive data at
  instrumentation and ingress.

To run the packaged web application with Compose:

```sh
docker compose --profile web up -d --build
```

The web port remains bound to loopback. Put a properly configured trusted
reverse proxy in front of it for remote UI access. The Compose profile does not
add public TLS or authentication.

## Environment variables

| Variable | Used by | Description |
|---|---|---|
| `CLICKHOUSE_URL` | Next.js | ClickHouse HTTP URL; host process uses `http://localhost:8123`, Compose web uses `http://clickhouse:8123` |
| `CLICKHOUSE_USER` | ClickHouse, Collector, Next.js | Local ClickHouse account |
| `CLICKHOUSE_PASSWORD` | ClickHouse, Collector, Next.js | Local ClickHouse password |
| `OTEL_SERVICE_NAME` | Instrumented app | Service identity attached to emitted spans |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | Instrumented app | OTLP/HTTP traces endpoint |

Never commit production credentials or real secrets.

## Development checks

From `apps/web`:

```sh
npm test
npx tsc --noEmit
npm run lint
npm run build
```

Validate Compose configuration from the repository root:

```sh
docker compose config -q
```

## Project status and docs

The [product vision](docs/product/vision.md), [MVP scope](docs/product/mvp-scope.md),
architecture specification, and ADRs remain useful design history. The
implemented routes and deployment behavior are documented here and in the
[Node.js integration guide](docs/integrations/nodejs.md).
