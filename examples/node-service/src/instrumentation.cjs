
const { NodeSDK } = require("@opentelemetry/sdk-node");

const {
  OTLPTraceExporter,
} = require("@opentelemetry/exporter-trace-otlp-http");

const {
  getNodeAutoInstrumentations,
} = require("@opentelemetry/auto-instrumentations-node");

// Exporter отправляет трассировки в Collector.
const traceExporter = new OTLPTraceExporter({
  url:
    process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT ||
    "http://otel-collector:4318/v1/traces",
});

// Создаём OpenTelemetry SDK.
const sdk = new NodeSDK({
  traceExporter,

  // Автоматически подключаем поддерживаемые instrumentation.
  instrumentations: [
    getNodeAutoInstrumentations(),
  ],
});

// Инициализируем OpenTelemetry до запуска HTTP-сервера.
sdk.start();

module.exports = sdk;
