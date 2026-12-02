import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

import { traceRepository } from "@/lib/repositories/trace.repository";

export const metadata: Metadata = {
  title: "Services",
};

function formatDuration(value: string): string {
  const normalized = String(value ?? "0").trim();

  if (!/^[+-]?\d+(\.\d+)?$/.test(normalized)) {
    return "N/A";
  }

  const integerPart = normalized.split(".")[0];
  const nanoseconds = BigInt(integerPart);

  if (nanoseconds >= 1_000_000_000n) {
    return `${(Number(nanoseconds) / 1_000_000_000).toFixed(2)} s`;
  }

  if (nanoseconds >= 1_000_000n) {
    return `${(Number(nanoseconds) / 1_000_000).toFixed(2)} ms`;
  }

  if (nanoseconds >= 1_000n) {
    return `${(Number(nanoseconds) / 1_000).toFixed(2)} μs`;
  }

  return `${nanoseconds} ns`;
}

function formatTimestamp(value: string): string {
  return value.replace("T", " ").replace(/Z$/, "");
}

function activityState(value: string): "Active" | "Idle" | "Unknown" {
  const timestamp = Date.parse(
    `${value.replace(" ", "T").replace(/Z$/, "")}Z`,
  );

  if (!Number.isFinite(timestamp)) {
    return "Unknown";
  }

  return Date.now() - timestamp <= 5 * 60 * 1000 ? "Active" : "Idle";
}

export default function ServicesPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <ServicesContent />
    </Suspense>
  );
}

async function ServicesContent() {
  await connection();
  const services = await traceRepository.findServices();

  return (
    <main className="min-h-screen px-5 py-8 text-slate-200 sm:px-8">
      <div className="mx-auto max-w-[1440px] space-y-7">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">
            Traceforge / Observability
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">
            Services
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Services discovered from received OpenTelemetry spans.
          </p>
        </header>

        <section className="overflow-hidden rounded-xl border border-slate-800 bg-[#101720]">
          {services.length === 0 ? (
            <div className="px-6 py-20 text-center">
              <h2 className="text-lg font-medium text-white">
                No services discovered
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Send traces to the configured OTLP Collector to populate this
                list.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-4 font-medium">Service</th>
                    <th className="px-5 py-4 text-right font-medium">Traces</th>
                    <th className="px-5 py-4 text-right font-medium">Spans</th>
                    <th className="px-5 py-4 text-right font-medium">
                      Error traces
                    </th>
                    <th className="px-5 py-4 text-right font-medium">
                      Avg. request duration
                    </th>
                    <th className="px-5 py-4 text-right font-medium">
                      Last observed
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {services.map((service) => {
                    const state = activityState(service.lastSeen);

                    return (
                      <tr
                        key={service.serviceName}
                        className="border-b border-slate-800/70 last:border-0"
                      >
                        <td className="px-5 py-4">
                          <Link
                            href={`/services/${encodeURIComponent(service.serviceName)}`}
                            className="font-medium text-slate-200 hover:text-blue-400"
                          >
                            {service.serviceName}
                          </Link>
                          <span
                            className={`ml-3 inline-flex items-center gap-1.5 text-xs ${
                              state === "Active"
                                ? "text-emerald-400"
                                : "text-slate-500"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                state === "Active"
                                  ? "bg-emerald-400"
                                  : "bg-slate-600"
                              }`}
                            />
                            {state}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right tabular-nums text-slate-300">
                          {service.totalTraces.toLocaleString()}
                        </td>
                        <td className="px-5 py-4 text-right tabular-nums text-slate-300">
                          {service.totalSpans.toLocaleString()}
                        </td>
                        <td className="px-5 py-4 text-right tabular-nums text-rose-300">
                          {service.errorCount.toLocaleString()}
                        </td>
                        <td className="px-5 py-4 text-right font-mono text-xs text-slate-300">
                          {formatDuration(service.averageDurationNs)}
                        </td>
                        <td className="px-5 py-4 text-right font-mono text-xs text-slate-500">
                          {formatTimestamp(service.lastSeen)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function PageLoading() {
  return (
    <main className="min-h-screen px-8 py-10">
      <div className="mx-auto max-w-[1440px] animate-pulse space-y-6">
        <div className="h-8 w-56 rounded bg-slate-800" />
        <div className="h-80 rounded-xl bg-slate-800" />
      </div>
    </main>
  );
}
