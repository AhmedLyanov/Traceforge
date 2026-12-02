import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import {
  traceRepository,
  type TraceSearchFilters,
} from "@/lib/repositories/trace.repository";
import { formatDurationNs } from "@/lib/traces/format-duration";

interface ServicePageProps {
  params: Promise<{ serviceName: string }>;
}

export async function generateMetadata({
  params,
}: ServicePageProps): Promise<Metadata> {
  const { serviceName } = await params;
  return { title: serviceName };
}

export default function ServicePage({ params }: ServicePageProps) {
  return (
    <Suspense fallback={<PageLoading />}>
      <ServiceContent params={params} />
    </Suspense>
  );
}

async function ServiceContent({ params }: ServicePageProps) {
  const { serviceName } = await params;

  if (!serviceName || serviceName.length > 120) {
    notFound();
  }

  await connection();

  const summary =
    await traceRepository.findServiceSummary(serviceName);

  if (!summary) {
    notFound();
  }

  const filters: TraceSearchFilters = {
    page: 1,
    limit: 25,
    search: "",
    serviceName,
    httpMethod: "",
    status: "all",
    minDurationMs: 0,
    includeHealthChecks: true,
  };
  const recent = await traceRepository.searchTraces(filters);

  return (
    <main className="min-h-screen px-5 py-8 text-slate-200 sm:px-8">
      <div className="mx-auto max-w-[1440px] space-y-7">
        <header>
          <Link
            href="/services"
            className="text-xs text-slate-500 hover:text-blue-400"
          >
            ← All services
          </Link>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">
            Service
          </p>
          <h1 className="mt-2 break-all text-3xl font-semibold tracking-tight text-white">
            {summary.serviceName}
          </h1>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard label="Traces" value={summary.totalTraces} />
          <SummaryCard label="Spans" value={summary.totalSpans} />
          <SummaryCard
            label="Error traces"
            value={summary.errorCount}
            warning={summary.errorCount > 0}
          />
          <div className="rounded-xl border border-slate-800 bg-[#101720] p-5">
            <p className="text-sm text-slate-500">Average request duration</p>
            <p className="mt-3 text-2xl font-semibold text-white">
              {formatDurationNs(summary.averageDurationNs)}
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Recent traces</h2>
            <p className="mt-1 text-sm text-slate-500">
              Latest root requests attributed to this service.
            </p>
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#101720]">
            {recent.traces.length === 0 ? (
              <p className="px-6 py-12 text-center text-sm text-slate-500">
                No recent root requests found for this service.
              </p>
            ) : (
              <div className="divide-y divide-slate-800/70">
                {recent.traces.map((trace) => (
                  <Link
                    key={trace.traceId}
                    href={`/traces/${trace.traceId}`}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-slate-800/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-200">
                        {[trace.httpMethod, trace.httpRoute]
                          .filter(Boolean)
                          .join(" ") ||
                          trace.rootSpanName ||
                          "Unknown operation"}
                      </p>
                      <p className="mt-1 font-mono text-[10px] text-slate-600">
                        {trace.traceId}
                      </p>
                    </div>
                    <div className="flex items-center gap-5 text-xs">
                      <span className="font-mono text-slate-300">
                        {formatDurationNs(trace.durationNs)}
                      </span>
                      <span className="text-slate-500">
                        {trace.httpStatusCode || "No HTTP status"}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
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
  value: number;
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
        {value.toLocaleString()}
      </p>
    </div>
  );
}

function PageLoading() {
  return (
    <main className="min-h-screen px-8 py-10">
      <div className="mx-auto max-w-[1440px] animate-pulse space-y-6">
        <div className="h-8 w-56 rounded bg-slate-800" />
        <div className="h-32 rounded-xl bg-slate-800" />
      </div>
    </main>
  );
}
