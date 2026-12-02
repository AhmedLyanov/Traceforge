
import { connection, NextResponse } from "next/server";

import { traceRepository } from "@/lib/repositories/trace.repository";
import { parseTraceSearchParams } from "@/lib/traces/trace-search";
import { logServerError } from "@/lib/server/log-error";

export async function GET(request: Request) {
  await connection();

  try {
    const { searchParams } = new URL(request.url);
    const parsed = parseTraceSearchParams(searchParams);

    if (!parsed.valid) {
      return NextResponse.json(
        { error: parsed.error },
        { status: 400 },
      );
    }

    const filters = parsed.filters;

    const result = await traceRepository.searchTraces({
      ...filters,
    });

    return NextResponse.json({
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
      filters: {
        search: filters.search,
        service: filters.serviceName,
        method: filters.httpMethod,
        status: filters.status,
        minDurationMs: filters.minDurationMs,
        healthChecksIncluded: filters.includeHealthChecks,
      },

      traces: result.traces,
    });
  } catch (error) {
    logServerError("[Trace Explorer API]", error);

    return NextResponse.json(
      {
        error: "Failed to retrieve traces",
      },
      { status: 500 },
    );
  }
}
