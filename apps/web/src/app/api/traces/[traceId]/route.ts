
import { NextResponse } from "next/server";

import { traceRepository } from "@/lib/repositories/trace.repository";
import { buildTraceTree } from "@/lib/traces/build-trace-tree";
import { buildTraceDiagnostics } from "@/lib/traces/build-trace-diagnostics";
import { buildWaterfall } from "@/lib/traces/build-waterfall";
import { logServerError } from "@/lib/server/log-error";

interface RouteContext {
  params: Promise<{
    traceId: string;
  }>;
}

export async function GET(
  _request: Request,
  { params }: RouteContext,
) {
  try {
    // 1. Extract Trace ID from URL.
    const { traceId } = await params;

    // 2. Validate OpenTelemetry Trace ID.
    if (!/^[0-9a-f]{32}$/i.test(traceId)) {
      return NextResponse.json(
        {
          error: "Invalid Trace ID",
          message: "Trace ID must contain 32 hexadecimal characters.",
        },
        { status: 400 },
      );
    }

    const normalizedTraceId = traceId.toLowerCase();

    // 3. Retrieve spans from ClickHouse.
    const spans = await traceRepository.findSpansByTraceId(
      normalizedTraceId,
    );

    // 4. Check whether the trace exists.
    if (spans.length === 0) {
      return NextResponse.json(
        {
          error: "Trace not found",
          traceId: normalizedTraceId,
        },
        { status: 404 },
      );
    }

    // 5. Reconstruct the trace hierarchy.
    const {
      roots,
      orphanedSpanCount,
      cyclicSpanCount,
    } = buildTraceTree(spans);
    const diagnostics = buildTraceDiagnostics(spans, {
      orphanedSpanCount,
      cyclicSpanCount,
    });

    // 6. Calculate Waterfall Timeline data.
    const waterfall = buildWaterfall(roots);

    // 7. Return the complete trace response.
    return NextResponse.json({
      traceId: normalizedTraceId,

      totalSpans: spans.length,
      rootSpanCount: roots.length,

      diagnostics,

      roots,
      waterfall,
    });
  } catch (error) {
    logServerError("[Trace API] Failed to retrieve trace", error);

    return NextResponse.json(
      {
        error: "Failed to retrieve trace",
        message: "An internal server error occurred.",
      },
      { status: 500 },
    );
  }
}
