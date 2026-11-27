
const http = require("node:http");

const {
  trace,
  SpanStatusCode,
} = require("@opentelemetry/api");

const sdk = require("./instrumentation.cjs");

const PORT = Number(process.env.PORT || 3000);

// Получаем Tracer для собственных операций.
const tracer = trace.getTracer(
  "traceforge-demo-service",
  "0.1.0"
);

// Имитация асинхронной операции.
const delay = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

// Формирование JSON-ответа.
function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
  });

  res.end(JSON.stringify(data));
}

// Выполнение операции с собственным Span.
async function runStep(
  name,
  durationMs,
  attributes = {},
  shouldFail = false
) {
  return tracer.startActiveSpan(name, async (span) => {
    const startedAt = Date.now();

    span.setAttributes(attributes);

    try {
      await delay(durationMs);

      if (shouldFail) {
        throw new Error(`Operation ${name} failed`);
      }

      return {
        operation: name,
        durationMs: Date.now() - startedAt,
      };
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

// HTTP-сервер.
const server = http.createServer(async (req, res) => {
  const url = new URL(
    req.url || "/",
    `http://${req.headers.host || "localhost"}`
  );

  try {
    if (req.method !== "GET") {
      return sendJson(res, 405, {
        error: "Method not allowed",
      });
    }

    // Проверка работоспособности.
    if (url.pathname === "/health") {
      return sendJson(res, 200, {
        status: "ok",
        service: "traceforge-demo-service",
      });
    }

    // Имитация длительной операции.
    if (url.pathname === "/demo/slow") {
      const result = await runStep(
        "demo.slow-operation",
        1500,
        {
          "demo.scenario": "slow",
        }
      );

      return sendJson(res, 200, {
        success: true,
        result,
      });
    }

    // Несколько последовательных операций.
    if (url.pathname === "/demo/workflow") {
      const steps = [];

      steps.push(
        await runStep("order.validate", 40, {
          "order.step": "validation",
        })
      );

      steps.push(
        await runStep("order.database-query", 120, {
          "db.operation.name": "SELECT",
          "order.step": "database",
        })
      );

      steps.push(
        await runStep("order.payment-authorize", 250, {
          "order.step": "payment",
        })
      );

      return sendJson(res, 200, {
        success: true,
        steps,
        totalSteps: steps.length,
      });
    }

    // Намеренно создаём ошибку для проверки tracing.
    if (url.pathname === "/demo/error") {
      await runStep(
        "demo.intentional-error",
        50,
        {
          "demo.scenario": "error",
        },
        true
      );
    }

    return sendJson(res, 404, {
      error: "Route not found",
    });

  } catch (error) {
    console.error("Request failed:", error.message);

    return sendJson(res, 500, {
      error: "Internal server error",
      message: error.message,
    });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(
    `Traceforge Demo Service running on port ${PORT}`
  );
});

// Корректно завершаем сервер и отправляем оставшиеся Span.
async function shutdown() {
  console.log("Shutting down Demo Service...");

  server.close(async () => {
    try {
      await sdk.shutdown();
      console.log("OpenTelemetry shutdown completed.");
      process.exit(0);
    } catch (error) {
      console.error("OpenTelemetry shutdown failed:", error);
      process.exit(1);
    }
  });
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
