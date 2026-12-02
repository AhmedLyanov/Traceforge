
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

import {
  traceRepository,
  type TraceSearchFilters,
} from "@/lib/repositories/trace.repository";

interface TraceExplorerPageProps {
  searchParams: Promise<{
    page?: string;
    search?: string;
    service?: string;
    method?: string;
    status?: string;
    minDurationMs?: string;
    includeHealthChecks?: string;
  }>;
}

const PAGE_SIZE = 25;

const HTTP_METHODS = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "OPTIONS",
  "HEAD",
];

function formatDuration(value: string): string {
  const ns = BigInt(value);

  if (ns >= 1_000_000_000n) {
    const hundredths = ns / 10_000_000n;

    return `${hundredths / 100n}.${(hundredths % 100n)
      .toString()
      .padStart(2, "0")} s`;
  }

  if (ns >= 1_000_000n) {
    const hundredths = ns / 10_000n;

    return `${hundredths / 100n}.${(hundredths % 100n)
      .toString()
      .padStart(2, "0")} ms`;
  }

  const hundredths = ns / 10n;

  return `${hundredths / 100n}.${(hundredths % 100n)
    .toString()
    .padStart(2, "0")} μs`;
}

function formatTimestamp(value: string): string {
  return value.replace("T", " ").split(".")[0];
}

function getStatusStyle(status: string): string {
  const code = Number(status);

  if (code >= 500) {
    return "border-rose-500/30 bg-rose-500/10 text-rose-400";
  }

  if (code >= 400) {
    return "border-amber-500/30 bg-amber-500/10 text-amber-400";
  }

  if (code >= 200 && code < 400) {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-400";
  }

  return "border-slate-700 bg-slate-800 text-slate-400";
}

function buildPageUrl(
  page: number,
  filters: TraceSearchFilters,
): string {
  const params = new URLSearchParams();

  params.set("page", String(page));

  if (filters.search) {
    params.set("search", filters.search);
  }

  if (filters.serviceName) {
    params.set("service", filters.serviceName);
  }

  if (filters.httpMethod) {
    params.set("method", filters.httpMethod);
  }

  if (filters.status !== "all") {
    params.set("status", filters.status);
  }

  if (filters.minDurationMs > 0) {
    params.set(
      "minDurationMs",
      String(filters.minDurationMs),
    );
  }

  if (filters.includeHealthChecks) {
    params.set("includeHealthChecks", "true");
  }

  return `/traces?${params.toString()}`;
}

export default function TraceExplorerPage({
  searchParams,
}: TraceExplorerPageProps) {
  return (
    <Suspense fallback={<ExplorerLoading />}>
      <TraceExplorerContent searchParams={searchParams} />
    </Suspense>
  );
}

async function TraceExplorerContent({
  searchParams,
}: TraceExplorerPageProps) {
  const params = await searchParams;

  const requestedPage = Number(params.page ?? 1);
  const requestedDuration = Number(params.minDurationMs ?? 0);

  const status = params.status ?? "all";

  const validStatus =
    ["all", "success", "error"].includes(status) ||
    /^[1-5]\d{2}$/.test(status);

  const method = (params.method ?? "").toUpperCase();

  const filters: TraceSearchFilters = {
    page:
      Number.isInteger(requestedPage) && requestedPage > 0
        ? Math.min(requestedPage, 1_000_000)
        : 1,

    limit: PAGE_SIZE,

    search: (params.search ?? "").slice(0, 200).trim(),

    serviceName: (params.service ?? "").slice(0, 120),

    httpMethod: HTTP_METHODS.includes(method) ? method : "",

    status: validStatus ? status : "all",

    minDurationMs:
      Number.isFinite(requestedDuration) &&
      requestedDuration >= 0 &&
      requestedDuration <= 3_600_000
        ? requestedDuration
        : 0,

    includeHealthChecks:
      params.includeHealthChecks === "true",
  };

  await connection();

  const [result, services] = await Promise.all([
    traceRepository.searchTraces(filters),
    traceRepository.findServiceNames(),
  ]);

  const errorCount = result.traces.filter(
    (trace) => Number(trace.httpStatusCode) >= 400,
  ).length;

  const hasFilters =
    filters.search !== "" ||
    filters.serviceName !== "" ||
    filters.httpMethod !== "" ||
    filters.status !== "all" ||
    filters.minDurationMs > 0 ||
    filters.includeHealthChecks;

  const startItem =
    result.total === 0
      ? 0
      : (result.page - 1) * result.limit + 1;

  const endItem = Math.min(
    result.page * result.limit,
    result.total,
  );

  return (
    <main className="min-h-screen bg-[#0b0f14] px-5 py-10 text-slate-200 sm:px-8">
      <div className="mx-auto max-w-[1440px] space-y-8">

        <header className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">
              Traceforge / Observability
            </p>

            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">
              Trace Explorer
            </h1>

            <p className="mt-2 text-sm text-slate-400">
              Explore and investigate requests across your services.
            </p>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#101720] px-4 py-3">
            <p className="text-xs text-slate-500">
              Matching traces
            </p>

            <p className="mt-1 text-xl font-semibold text-white">
              {result.total}
            </p>
          </div>
        </header>
        <section className="grid gap-4 sm:grid-cols-3">
          <SummaryCard
            label="Matching traces"
            value={result.total.toString()}
          />

          <SummaryCard
            label="Available services"
            value={services.length.toString()}
          />

          <SummaryCard
            label="HTTP errors on this page"
            value={errorCount.toString()}
            warning={errorCount > 0}
          />
        </section>

        {/* Filters */}
        <section className="space-y-4 rounded-xl border border-slate-800 bg-[#101720] p-5">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Search and filters
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Narrow down traces by request, service and performance.
            </p>
          </div>

          <form action="/traces" method="GET" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">

              <div className="space-y-2 xl:col-span-2">
                <label
                  htmlFor="trace-search"
                  className="text-xs font-medium text-slate-400"
                >
                  Search
                </label>

                <input
                  id="trace-search"
                  name="search"
                  type="search"
                  defaultValue={filters.search}
                  placeholder="Trace ID, endpoint, service..."
                  className="h-10 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-blue-500"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="service"
                  className="text-xs font-medium text-slate-400"
                >
                  Service
                </label>

                <select
                  id="service"
                  name="service"
                  defaultValue={filters.serviceName}
                  className="h-10 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white outline-none focus:border-blue-500"
                >
                  <option value="">All services</option>

                  {services.map((service) => (
                    <option key={service} value={service}>
                      {service}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="method"
                  className="text-xs font-medium text-slate-400"
                >
                  HTTP method
                </label>

                <select
                  id="method"
                  name="method"
                  defaultValue={filters.httpMethod}
                  className="h-10 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white outline-none focus:border-blue-500"
                >
                  <option value="">All methods</option>

                  {HTTP_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="status"
                  className="text-xs font-medium text-slate-400"
                >
                  HTTP status
                </label>

                <select
                  id="status"
                  name="status"
                  defaultValue={filters.status}
                  className="h-10 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white outline-none focus:border-blue-500"
                >
                  <option value="all">All statuses</option>
                  <option value="success">Success (2xx–3xx)</option>
                  <option value="error">Errors (4xx–5xx)</option>
                  <option value="200">200 OK</option>
                  <option value="400">400 Bad Request</option>
                  <option value="404">404 Not Found</option>
                  <option value="500">500 Internal Server Error</option>
                  <option value="503">503 Service Unavailable</option>
                </select>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="min-duration"
                  className="text-xs font-medium text-slate-400"
                >
                  Minimum duration (ms)
                </label>

                <input
                  id="min-duration"
                  name="minDurationMs"
                  type="number"
                  min="0"
                  max="3600000"
                  step="1"
                  defaultValue={
                    filters.minDurationMs || ""
                  }
                  placeholder="e.g. 100"
                  className="h-10 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-4">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-400">
                <input
                  type="checkbox"
                  name="includeHealthChecks"
                  value="true"
                  defaultChecked={filters.includeHealthChecks}
                  className="h-4 w-4 accent-blue-500"
                />
                Include healthcheck requests
              </label>

              <div className="flex items-center gap-3">
                {hasFilters && (
                  <Link
                    href="/traces"
                    className="text-sm text-slate-400 transition hover:text-white"
                  >
                    Clear filters
                  </Link>
                )}

                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-500"
                >
                  Apply filters
                </button>
              </div>
            </div>
          </form>
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Recent traces
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {result.total} matching records
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#101720]">
            {result.traces.length === 0 ? (
              <div className="px-6 py-20 text-center">
                <h3 className="text-lg font-medium text-white">
                  No traces found
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Try changing your search criteria.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="px-5 py-4 font-medium">Request</th>
                      <th className="px-5 py-4 font-medium">Service</th>
                      <th className="px-5 py-4 font-medium">Status</th>
                      <th className="px-5 py-4 text-right font-medium">Duration</th>
                      <th className="px-5 py-4 text-right font-medium">Spans</th>
                      <th className="px-5 py-4 text-right font-medium">Started at</th>
                    </tr>
                  </thead>

                  <tbody>
                    {result.traces.map((trace) => {
                      const requestLabel = [
                        trace.httpMethod,
                        trace.httpRoute,
                      ]
                        .filter(Boolean)
                        .join(" ");

                      return (
                        <tr
                          key={trace.traceId}
                          className="border-b border-slate-800/70 transition hover:bg-slate-800/50 last:border-0"
                        >
                          <td className="px-5 py-4">
                            <Link
                              href={`/traces/${trace.traceId}`}
                              className="group block"
                            >
                              <p className="text-sm font-medium text-slate-200 transition group-hover:text-blue-400">
                                {requestLabel ||
                                  trace.rootSpanName ||
                                  "Unknown operation"}
                              </p>

                              <p className="mt-1 font-mono text-[10px] text-slate-600">
                                {trace.traceId}
                              </p>
                            </Link>
                          </td>

                          <td className="px-5 py-4">
                            <span className="rounded-md bg-slate-800 px-2 py-1 text-xs text-slate-300">
                              {trace.serviceName || "Unknown"}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`rounded-md border px-2 py-1 text-xs ${getStatusStyle(
                                trace.httpStatusCode,
                              )}`}
                            >
                              {trace.httpStatusCode || "N/A"}
                            </span>
                          </td>

                          <td className="px-5 py-4 text-right font-mono text-xs text-slate-300">
                            {formatDuration(trace.durationNs)}
                          </td>

                          <td className="px-5 py-4 text-right text-sm tabular-nums text-slate-400">
                            {trace.totalSpans}
                          </td>

                          <td className="px-5 py-4 text-right font-mono text-[11px] text-slate-500">
                            {formatTimestamp(trace.startedAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-slate-500">
              Showing {startItem}–{endItem} of {result.total}
            </p>

            <div className="flex items-center gap-2">
              {result.page > 1 ? (
                <Link
                  href={buildPageUrl(result.page - 1, filters)}
                  className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 transition hover:bg-slate-800"
                >
                  Previous
                </Link>
              ) : (
                <span className="cursor-not-allowed rounded-lg border border-slate-800 px-3 py-2 text-sm text-slate-600">
                  Previous
                </span>
              )}

              <span className="px-2 text-xs tabular-nums text-slate-400">
                Page {result.page} of {result.totalPages}
              </span>

              {result.page < result.totalPages ? (
                <Link
                  href={buildPageUrl(result.page + 1, filters)}
                  className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 transition hover:bg-slate-800"
                >
                  Next
                </Link>
              ) : (
                <span className="cursor-not-allowed rounded-lg border border-slate-800 px-3 py-2 text-sm text-slate-600">
                  Next
                </span>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function SummaryCard({
  label,
  value,
  warning = false,
}: {
  label: string;
  value: string;
  warning?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-[#101720] p-5">
      <p className="text-sm text-slate-500">{label}</p>

      <p
        className={`mt-3 text-2xl font-semibold ${
          warning ? "text-rose-400" : "text-white"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function ExplorerLoading() {
  return (
    <main className="min-h-screen bg-[#0b0f14] px-8 py-10">
      <div className="mx-auto max-w-[1440px] animate-pulse space-y-6">
        <div className="h-8 w-56 rounded bg-slate-800" />

        <div className="grid grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="h-28 rounded-xl bg-slate-800"
            />
          ))}
        </div>

        <div className="h-96 rounded-xl bg-slate-800" />
      </div>
    </main>
  );
}
