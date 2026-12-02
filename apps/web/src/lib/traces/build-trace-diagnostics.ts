import type { TraceSpan } from "@/lib/repositories/trace.repository";

export interface TraceDiagnostics {
  orphanedSpanCount: number;
  cyclicSpanCount: number;
  failedSpanCount: number;
  httpErrorSpanCount: number;
  exceptionSpanCount: number;
}

export function buildTraceDiagnostics(
  spans: TraceSpan[],
  relationshipIssues: Pick<
    TraceDiagnostics,
    "orphanedSpanCount" | "cyclicSpanCount"
  >,
): TraceDiagnostics {
  let failedSpanCount = 0;
  let httpErrorSpanCount = 0;
  let exceptionSpanCount = 0;

  for (const span of spans) {
    const httpStatus = Number(
      span.attributes["http.response.status_code"] ??
        span.attributes["http.status_code"] ??
        0,
    );
    const hasHttpError = httpStatus >= 400 && httpStatus < 600;
    const hasServerError = httpStatus >= 500 && httpStatus < 600;
    const hasException = span.events.some(
      (event) => event.name === "exception",
    );

    if (hasHttpError) httpErrorSpanCount++;
    if (hasException) exceptionSpanCount++;
    if (
      span.statusCode === "Error" ||
      hasException ||
      hasServerError
    ) {
      failedSpanCount++;
    }
  }

  return {
    ...relationshipIssues,
    failedSpanCount,
    httpErrorSpanCount,
    exceptionSpanCount,
  };
}

export function countTraceDiagnostics(
  diagnostics: TraceDiagnostics,
): number {
  return (
    diagnostics.orphanedSpanCount +
    diagnostics.cyclicSpanCount +
    diagnostics.failedSpanCount
  );
}
