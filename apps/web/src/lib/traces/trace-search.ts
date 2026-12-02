import type { TraceSearchFilters } from "@/lib/repositories/trace.repository";

const ALLOWED_METHODS = new Set([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "OPTIONS",
  "HEAD",
]);

const ALLOWED_STATUSES = new Set(["all", "success", "error"]);

export type TraceSearchValidation =
  | { valid: true; filters: TraceSearchFilters }
  | { valid: false; error: string };

export function resolveTracePagination(
  total: number,
  requestedPage: number,
  limit: number,
) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(requestedPage, totalPages);

  return {
    page,
    limit,
    totalPages,
    offset: (page - 1) * limit,
  };
}

export function buildTraceSearchResult<T>(
  traces: T[],
  total: number,
  pagination: ReturnType<typeof resolveTracePagination>,
) {
  return {
    traces,
    total,
    page: pagination.page,
    limit: pagination.limit,
    totalPages: pagination.totalPages,
  };
}

export function parseTraceSearchParams(
  searchParams: URLSearchParams,
  limit = 25,
): TraceSearchValidation {
  const page = Number(searchParams.get("page") ?? 1);
  const pageSize = Number(searchParams.get("limit") ?? limit);
  const search = (searchParams.get("search") ?? "").trim();
  const serviceName = searchParams.get("service") ?? "";
  const httpMethod = (searchParams.get("method") ?? "").toUpperCase();
  const status = (searchParams.get("status") ?? "all").toLowerCase();
  const minDurationMs = Number(
    searchParams.get("minDurationMs") ?? 0,
  );

  if (!Number.isInteger(page) || page < 1 || page > 1_000_000) {
    return { valid: false, error: "Invalid page number" };
  }

  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    return {
      valid: false,
      error: "Limit must be between 1 and 100",
    };
  }

  if (search.length > 200 || serviceName.length > 120) {
    return { valid: false, error: "Search filter is too long" };
  }

  if (httpMethod && !ALLOWED_METHODS.has(httpMethod)) {
    return { valid: false, error: "Unsupported HTTP method" };
  }

  if (
    !ALLOWED_STATUSES.has(status) &&
    !/^[1-5]\d{2}$/.test(status)
  ) {
    return { valid: false, error: "Unsupported status filter" };
  }

  if (
    !Number.isFinite(minDurationMs) ||
    minDurationMs < 0 ||
    minDurationMs > 3_600_000
  ) {
    return { valid: false, error: "Invalid minimum duration" };
  }

  return {
    valid: true,
    filters: {
      page,
      limit: pageSize,
      search,
      serviceName,
      httpMethod,
      status,
      minDurationMs,
      includeHealthChecks:
        searchParams.get("includeHealthChecks") === "true",
    },
  };
}
