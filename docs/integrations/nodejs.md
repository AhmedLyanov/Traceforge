# Node.js OpenTelemetry integration

This guide instruments an independent Node.js application and sends traces to
the local Traceforge Collector. It does not depend on the Traceforge demo
service.

## Packages

Install the OpenTelemetry packages in the application being observed. Keep the
SDK, exporter, and auto-instrumentation package on compatible versions; the
Traceforge demo service's lockfile is a working version reference.

```sh
npm install @opentelemetry/api
npm install --save-exact \
  @opentelemetry/sdk-node \
  @opentelemetry/exporter-trace-otlp-http \
  @opentelemetry/auto-instrumentations-node
```

## Configure the exporter

Create `instrumentation.cjs` in the application:

```js
const { NodeSDK } = require("@opentelemetry/sdk-node");
const {
  OTLPTraceExporter,
} = require("@opentelemetry/exporter-trace-otlp-http");
const {
  getNodeAutoInstrumentations,
} = require("@opentelemetry/auto-instrumentations-node");

const sdk = new NodeSDK({
  traceExporter: new OTLPTraceExporter({
    url:
      process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT ??
      "http://localhost:4318/v1/traces",
  }),
  instrumentations: [getNodeAutoInstrumentations()],
});

sdk.start();

async function shutdown() {
  await sdk.shutdown();
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
```

Start the telemetry SDK before importing or starting the HTTP framework. This
allows automatic instrumentation to patch supported modules before they load.
For example:

```json
{
  "scripts": {
    "start": "node --require ./instrumentation.cjs ./src/server.cjs"
  }
}
```

Set a stable, non-secret service identity and the traces endpoint:

```sh
OTEL_SERVICE_NAME=roomix-api \
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=http://localhost:4318/v1/traces \
npm start
```

The local collector accepts OTLP/HTTP at `http://localhost:4318/v1/traces` and
OTLP/gRPC at `localhost:4317`. The example above uses OTLP/HTTP.

## Automatic HTTP instrumentation

`getNodeAutoInstrumentations()` instruments supported HTTP clients and servers.
Incoming request context and outgoing client context are propagated through
standard OpenTelemetry context propagation when supported by the framework and
runtime. Keep instrumentation initialization before application imports; use
the SDK-specific instrumentation configuration to disable libraries that are
not appropriate for your app.

Avoid recording credentials, request bodies, cookies, or sensitive query
parameters in spans. Baggage may cross service boundaries and should not carry
secrets.

## Manual spans

Use the API package to add business-level spans around operations that
automatic instrumentation cannot describe:

```js
const { trace, SpanStatusCode } = require("@opentelemetry/api");

const tracer = trace.getTracer("roomix.orders", "1.0.0");

async function authorizeOrder(orderId) {
  return tracer.startActiveSpan("order.authorize", async (span) => {
    span.setAttribute("order.id", orderId);

    try {
      return await paymentProvider.authorize(orderId);
    } catch (error) {
      span.recordException(error);
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: error.message,
      });
      throw error;
    } finally {
      span.end();
    }
  });
}
```

Use non-sensitive identifiers for attributes. OpenTelemetry events such as
`exception` are shown in Trace Details and can contribute to Error Intelligence.

## Docker and network considerations

- A process running on the host uses `localhost:4318`.
- A container attached to the same Compose network uses
  `http://otel-collector:4318/v1/traces`.
- `localhost` inside a container refers to that container, not the Docker host.
- For an application on another machine, do not expose the current Collector
  listener directly. The local Compose receiver is unauthenticated and has no
  TLS.

Remote ingestion needs a trusted gateway or private network providing TLS,
authentication, an OTLP path allowlist, rate and payload-size limits, and
credential protection. Traceforge does not currently provide that gateway or
token lifecycle; do not treat public ingestion as supported.

## Troubleshooting

1. Check `docker compose ps` and wait for ClickHouse health before sending
   telemetry.
2. Check the collector logs with `docker compose logs otel-collector`.
3. Verify the app uses `/v1/traces` for OTLP/HTTP and the correct hostname from
   its network namespace.
4. Confirm `OTEL_SERVICE_NAME` is set and generate a new request after the
   process starts; spans are not retroactively instrumented.
5. Check ClickHouse connectivity at `http://localhost:3001/api/health/clickhouse`
   and look for the service under `/services`.
6. If traces arrive but are incomplete, confirm that instrumentation starts
   before framework modules and that the application shuts down the SDK
   gracefully so buffered spans can be exported.

## Data retention and privacy

The MVP has no retention policy, per-service quota, tenant isolation, or
credential management. ClickHouse storage persists in a Docker volume until
administratively removed or configured otherwise. Set an operational retention
and backup policy before keeping production telemetry, and keep sensitive data
out of telemetry at the source.
