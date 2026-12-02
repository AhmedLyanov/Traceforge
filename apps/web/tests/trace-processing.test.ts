import assert from "node:assert/strict";
import test from "node:test";

import type { TraceSpan } from "../src/lib/repositories/trace.repository.ts";
import { sanitizeTelemetryAttributes, sanitizeTelemetryText } from "../src/lib/telemetry/sanitize.ts";
import { buildTraceTree } from "../src/lib/traces/build-trace-tree.ts";
import { buildWaterfall } from "../src/lib/traces/build-waterfall.ts";
import { formatDurationNs } from "../src/lib/traces/format-duration.ts";
import {
  buildTraceDiagnostics,
  countTraceDiagnostics,
} from "../src/lib/traces/build-trace-diagnostics.ts";
import {
  buildTraceSearchResult,
  parseTraceSearchParams,
  resolveTracePagination,
} from "../src/lib/traces/trace-search.ts";

function span(
  spanId: string,
  parentSpanId: string | null = null,
  startTime = "2026-01-02 03:04:05.000000000",
  durationNs = "1000000",
): TraceSpan {
  return {
    traceId: "a".repeat(32),
    spanId,
    parentSpanId,
    name: spanId,
    kind: "Internal",
    serviceName: "test-service",
    startTime,
    durationNs,
    statusCode: "Unset",
    statusMessage: "",
    resourceAttributes: {},
    attributes: {},
    events: [],
  };
}

test("builds and orders a normal parent-child tree", () => {
  const result = buildTraceTree([
    span("child", "root", "2026-01-02 03:04:05.000000200"),
    span("root"),
  ]);

  assert.equal(result.roots.length, 1);
  assert.equal(result.roots[0].spanId, "root");
  assert.equal(result.roots[0].children[0].spanId, "child");
  assert.equal(result.cyclicSpanCount, 0);
});

test("preserves multiple roots and marks spans with missing parents", () => {
  const result = buildTraceTree([
    span("root-b", null, "2026-01-02 03:04:06.000000000"),
    span("orphan", "unknown", "2026-01-02 03:04:05.500000000"),
    span("root-a"),
  ]);

  assert.deepEqual(
    result.roots.map((root) => root.spanId),
    ["root-a", "orphan", "root-b"],
  );
  assert.equal(result.orphanedSpanCount, 1);
  assert.equal(result.roots[1].relationshipIssue, "missing-parent");
});

test("breaks cycles deterministically", () => {
  const result = buildTraceTree([
    span("b", "a"),
    span("a", "b"),
  ]);

  assert.equal(result.cyclicSpanCount, 1);
  assert.equal(result.roots.length, 1);
  assert.equal(result.roots[0].spanId, "a");
  assert.equal(result.roots[0].relationshipIssue, "cycle");
});

test("counts HTTP 5xx, OTel errors, and exception events in diagnostics", () => {
  const spans = [
    {
      ...span("http-500"),
      attributes: { "http.response.status_code": "500" },
    },
    {
      ...span("otel-error"),
      statusCode: "Error",
    },
    {
      ...span("exception"),
      events: [
        {
          timestamp: "",
          name: "exception",
          attributes: {},
        },
      ],
    },
    {
      ...span("http-404"),
      attributes: { "http.response.status_code": "404" },
    },
  ];
  const diagnostics = buildTraceDiagnostics(spans, {
    orphanedSpanCount: 1,
    cyclicSpanCount: 0,
  });

  assert.deepEqual(diagnostics, {
    orphanedSpanCount: 1,
    cyclicSpanCount: 0,
    failedSpanCount: 3,
    httpErrorSpanCount: 2,
    exceptionSpanCount: 1,
  });
  assert.equal(countTraceDiagnostics(diagnostics), 4);
});

test("rejects duplicate span IDs", () => {
  assert.throws(
    () => buildTraceTree([span("duplicate"), span("duplicate")]),
    /Duplicate SpanId/,
  );
});

test("waterfall keeps nanosecond offsets and durations exact", () => {
  const tree = buildTraceTree([
    span("root", null, "2026-01-02 03:04:05.000000001", "300"),
    span("child", "root", "2026-01-02 03:04:05.000000099", "900"),
  ]);
  const waterfall = buildWaterfall(tree.roots);

  assert.equal(waterfall.totalDurationNs, "998");
  assert.equal(waterfall.rows[0].startOffsetNs, "0");
  assert.equal(waterfall.rows[1].startOffsetNs, "98");
  assert.equal(waterfall.rows[1].durationNs, "900");
});

test("waterfall handles empty input and rejects invalid timestamps", () => {
  assert.deepEqual(buildWaterfall([]), {
    traceStartTime: "",
    totalDurationNs: "0",
    totalSpans: 0,
    rows: [],
  });

  assert.throws(
    () => buildWaterfall(buildTraceTree([span("bad", null, "invalid")]).roots),
    /Invalid ClickHouse timestamp/,
  );
});

test("iterative tree and waterfall processing supports deep traces", () => {
  const spans = Array.from({ length: 12_000 }, (_, index) =>
    span(
      `span-${index}`,
      index === 0 ? null : `span-${index - 1}`,
    ),
  );

  const tree = buildTraceTree(spans);
  const waterfall = buildWaterfall(tree.roots);

  assert.equal(tree.roots.length, 1);
  assert.equal(waterfall.totalSpans, 12_000);
  assert.equal(waterfall.rows.at(-1)?.depth, 11_999);
});

test("validates trace search filters and pagination boundaries", () => {
  const valid = parseTraceSearchParams(
    new URLSearchParams(
      "page=4&limit=100&search=checkout&method=post&status=503&minDurationMs=10&includeHealthChecks=true",
    ),
  );

  assert.equal(valid.valid, true);
  if (valid.valid) {
    assert.equal(valid.filters.page, 4);
    assert.equal(valid.filters.httpMethod, "POST");
    assert.equal(valid.filters.status, "503");
    assert.equal(valid.filters.includeHealthChecks, true);
  }

  assert.equal(
    parseTraceSearchParams(new URLSearchParams("page=0")).valid,
    false,
  );
  assert.equal(
    parseTraceSearchParams(new URLSearchParams("limit=101")).valid,
    false,
  );
  assert.equal(
    parseTraceSearchParams(new URLSearchParams("method=TRACE")).valid,
    false,
  );
  assert.equal(
    parseTraceSearchParams(new URLSearchParams("status=600")).valid,
    false,
  );

  const defaults = parseTraceSearchParams(new URLSearchParams());
  assert.equal(
    defaults.valid && defaults.filters.includeHealthChecks,
    false,
  );
});

test("empty trace search results retain a valid first page", () => {
  const pagination = resolveTracePagination(0, 100, 25);

  assert.deepEqual(pagination, {
    page: 1,
    limit: 25,
    totalPages: 1,
    offset: 0,
  });
  assert.deepEqual(buildTraceSearchResult([], 0, pagination), {
    traces: [],
    total: 0,
    page: 1,
    limit: 25,
    totalPages: 1,
  });

  assert.equal(
    resolveTracePagination(26, 100, 25).page,
    2,
  );
});

test("formats fractional ClickHouse average durations safely", () => {
  assert.equal(formatDurationNs("261384.11532287937"), "261.38 μs");
  assert.equal(formatDurationNs("1200000000.5"), "1.20 s");
  assert.equal(formatDurationNs("invalid"), "N/A");
});

test("redacts sensitive telemetry keys and values", () => {
  assert.equal(
    sanitizeTelemetryAttributes({
      authorization: "Bearer abc123",
      "http.url": "https://example.test/a?token=abc123",
      safe: "session=ok password=secret",
    }).authorization,
    "[REDACTED]",
  );
  assert.match(
    sanitizeTelemetryText("https://example.test/a?token=secret"),
    /token=\[REDACTED\]/,
  );
  assert.equal(
    sanitizeTelemetryText('{"client_secret":"abc123"}'),
    '{"client_secret":"[REDACTED]"}',
  );
  assert.doesNotMatch(
    sanitizeTelemetryText("Bearer abc123"),
    /abc123/,
  );
});
