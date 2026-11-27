
import { NextResponse } from "next/server";

import { traceRepository } from "@/lib/repositories/trace.repository";

const ALLOWED_METHODS = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "OPTIONS",
  "HEAD",
];

const ALLOWED_STATUSES = [
  "all",
  "success",
  "error",
];

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);

    const page = Number(searchParams.get("page") ?? 1);
    const limit = Number(searchParams.get("limit") ?? 25);

    const search = (searchParams.get("search") ?? "").trim();
    const serviceName = searchParams.get("service") ?? "";
    const httpMethod = (
      searchParams.get("method") ?? ""
    ).toUpperCase();

    const status = (
      searchParams.get("status") ?? "all"
    ).toLowerCase();

    const minDurationMs = Number(
      searchParams.get("minDurationMs") ?? 0,
    );

    const includeHealthChecks =
      searchParams.get("includeHealthChecks") === "true";

    if (
      !Number.isInteger(page) ||
      page < 1 ||
      page > 1_000_000
    ) {
      return NextResponse.json(
        { error: "Invalid page number" },
        { status: 400 },
      );
    }

    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    ) {
      return NextResponse.json(
        { error: "Limit must be between 1 and 100" },
        { status: 400 },
      );
    }

    if (search.length > 200 || serviceName.length > 120) {
      return NextResponse.json(
        { error: "Search filter is too long" },
        { status: 400 },
      );
    }

    if (
      httpMethod &&
      !ALLOWED_METHODS.includes(httpMethod)
    ) {
      return NextResponse.json(
        { error: "Unsupported HTTP method" },
        { status: 400 },
      );
    }

    const isStatusCode = /^[1-5]\d{2}$/.test(status);

    if (
      !ALLOWED_STATUSES.includes(status) &&
      !isStatusCode
    ) {
      return NextResponse.json(
        { error: "Unsupported status filter" },
        { status: 400 },
      );
    }

    if (
      !Number.isFinite(minDurationMs) ||
      minDurationMs < 0 ||
      minDurationMs > 3_600_000
    ) {
      return NextResponse.json(
        { error: "Invalid minimum duration" },
        { status: 400 },
      );
    }

    const result = await traceRepository.searchTraces({
      page,
      limit,
      search,
      serviceName,
      httpMethod,
      status,
      minDurationMs,
      includeHealthChecks,
    });

    return NextResponse.json({
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,

      filters: {
        search,
        service: serviceName,
        method: httpMethod,
        status,
        minDurationMs,
        healthChecksIncluded: includeHealthChecks,
      },

      traces: result.traces,
    });
  } catch (error) {
    console.error("[Trace Explorer API]", error);

    return NextResponse.json(
      {
        error: "Failed to retrieve traces",
      },
      { status: 500 },
    );
  }
}
