
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { traceRepository } from "@/lib/repositories/trace.repository";
import { buildTraceTree } from "@/lib/traces/build-trace-tree";
import {
  buildTraceDiagnostics,
  countTraceDiagnostics,
} from "@/lib/traces/build-trace-diagnostics";
import { buildWaterfall } from "@/lib/traces/build-waterfall";

import WaterfallTimeline from "@/components/traces/waterfall-timeline";

interface TracePageProps {
  params: Promise<{
    traceId: string;
  }>;
}

function formatDuration(value: string): string {
  const ns = BigInt(value);
  const hundredths = ns / 10_000n;

  return `${hundredths / 100n}.${(hundredths % 100n)
    .toString()
    .padStart(2, "0")} ms`;
}

export default function TracePage({ params }: TracePageProps) {
  return (
    <Suspense fallback={<TraceLoading />}>
      <TraceContent params={params} />
    </Suspense>
  );
}

async function TraceContent({ params }: TracePageProps) {
  const { traceId } = await params;

  if (!/^[0-9a-f]{32}$/i.test(traceId)) {
    notFound();
  }

  const normalizedTraceId = traceId.toLowerCase();

  await connection();

  const spans =
    await traceRepository.findSpansByTraceId(normalizedTraceId);

  if (spans.length === 0) {
    notFound();
  }

  const {
    roots,
    orphanedSpanCount,
    cyclicSpanCount,
  } = buildTraceTree(spans);
  const diagnostics = buildTraceDiagnostics(spans, {
    orphanedSpanCount,
    cyclicSpanCount,
  });

  const waterfall = buildWaterfall(roots);

  return (
    <main className="min-h-screen bg-[#0b0f14] px-5 py-10 text-slate-200 sm:px-8">
      <div className="mx-auto max-w-[1440px] space-y-8">
        <header className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">
              Traceforge / Observability
            </p>

            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">
              Trace Details
            </h1>

            <p className="mt-3 break-all font-mono text-xs text-slate-500">
              {normalizedTraceId}
            </p>
          </div>

          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-400">
            Trace loaded
          </span>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            label="Total spans"
            value={spans.length.toString()}
          />

          <SummaryCard
            label="Root spans"
            value={roots.length.toString()}
          />

          <SummaryCard
            label="Total duration"
            value={formatDuration(waterfall.totalDurationNs)}
          />

          <SummaryCard
            label="Diagnostics"
            value={countTraceDiagnostics(diagnostics).toString()}
            hint={`${diagnostics.failedSpanCount} failed spans · ${
              diagnostics.orphanedSpanCount + diagnostics.cyclicSpanCount
            } relationship issues`}
            warning={countTraceDiagnostics(diagnostics) > 0}
          />
        </section>

        <WaterfallTimeline
          rows={waterfall.rows}
          totalDurationNs={waterfall.totalDurationNs}
        />

        <footer className="border-t border-slate-800 pt-5 text-xs text-slate-600">
          Traceforge · Trace ID: {normalizedTraceId}
        </footer>
      </div>
    </main>
  );
}

function SummaryCard({
  label,
  value,
  hint,
  warning = false,
}: {
  label: string;
  value: string;
  hint?: string;
  warning?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-[#101720] p-5">
      <p className="text-sm text-slate-500">{label}</p>

      <p
        className={`mt-3 text-2xl font-semibold ${
          warning ? "text-amber-400" : "text-white"
        }`}
      >
        {value}
      </p>
      {hint && <p className="mt-2 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function TraceLoading() {
  return (
    <main className="min-h-screen bg-[#0b0f14] px-8 py-10">
      <div className="mx-auto max-w-[1440px] animate-pulse space-y-6">
        <div className="h-8 w-56 rounded bg-slate-800" />

        <div className="grid grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, index) => (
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
