import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

import { traceRepository } from "@/lib/repositories/trace.repository";

export const metadata: Metadata = {
  title: "Errors",
};

function formatTimestamp(value: string): string {
  return value.replace("T", " ").replace(/Z$/, "");
}

export default function ErrorsPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <ErrorsContent />
    </Suspense>
  );
}

async function ErrorsContent() {
  await connection();
  const errors = await traceRepository.findErrorGroups();

  return (
    <main className="min-h-screen px-5 py-8 text-slate-200 sm:px-8">
      <div className="mx-auto max-w-[1440px] space-y-7">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">
            Traceforge / Observability
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">
            Error Intelligence
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Recurring exceptions, spans marked as errors, and failed HTTP
            requests from stored telemetry.
          </p>
        </header>

        <section className="overflow-hidden rounded-xl border border-slate-800 bg-[#101720]">
          {errors.length === 0 ? (
            <div className="px-6 py-20 text-center">
              <h2 className="text-lg font-medium text-white">
                No error signals found
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Exceptions and failed requests will appear here when present in
                received traces.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1150px] text-left">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-4 font-medium">Error</th>
                    <th className="px-5 py-4 font-medium">Service</th>
                    <th className="px-5 py-4 text-right font-medium">
                      Occurrences
                    </th>
                    <th className="px-5 py-4 text-right font-medium">
                      Latest occurrence
                    </th>
                    <th className="px-5 py-4 font-medium">Representative trace</th>
                  </tr>
                </thead>
                <tbody>
                  {errors.map((error) => (
                    <tr
                      key={[
                        error.category,
                        error.serviceName,
                        error.errorType,
                        error.message,
                      ].join(":")}
                      className="border-b border-slate-800/70 last:border-0"
                    >
                      <td className="max-w-[520px] px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className="rounded border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] uppercase tracking-wide text-rose-300">
                            {error.category}
                          </span>
                          <span className="font-medium text-slate-200">
                            {error.errorType}
                          </span>
                        </div>
                        <p className="mt-2 break-words text-xs text-slate-500">
                          {error.message}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-300">
                        {error.serviceName || "Unknown"}
                      </td>
                      <td className="px-5 py-4 text-right font-mono text-sm text-white">
                        {error.occurrences.toLocaleString()}
                      </td>
                      <td className="px-5 py-4 text-right font-mono text-xs text-slate-500">
                        {formatTimestamp(error.latestOccurrence)}
                      </td>
                      <td className="px-5 py-4">
                        <Link
                          href={`/traces/${error.representativeTraceId}`}
                          className="font-mono text-xs text-blue-400 hover:text-blue-300"
                        >
                          {error.representativeTraceId}
                        </Link>
                      </td>
                    </tr>
                  ))}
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
