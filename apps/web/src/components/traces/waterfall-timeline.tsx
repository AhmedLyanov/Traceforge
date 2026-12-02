
"use client";

import { useState } from "react";

import SpanInspector, {
  type SpanInspectorData,
} from "@/components/traces/span-inspector";

interface WaterfallRow extends SpanInspectorData {
  endOffsetNs: string;
  depth: number;
  relationshipIssue?: "missing-parent" | "cycle";
}

interface WaterfallTimelineProps {
  rows: WaterfallRow[];
  totalDurationNs: string;
}

function formatDuration(value: string): string {
  const ns = BigInt(value);

  if (ns >= 1_000_000_000n) {
    return `${(Number(ns) / 1_000_000_000).toFixed(3)} s`;
  }

  if (ns >= 1_000_000n) {
    const hundredths = ns / 10_000n;

    return `${hundredths / 100n}.${(hundredths % 100n)
      .toString()
      .padStart(2, "0")} ms`;
  }

  if (ns >= 1_000n) {
    const hundredths = ns / 10n;

    return `${hundredths / 100n}.${(hundredths % 100n)
      .toString()
      .padStart(2, "0")} μs`;
  }

  return `${ns} ns`;
}

function getPercentage(value: string, total: string): number {
  const valueNs = BigInt(value);
  const totalNs = BigInt(total);

  if (totalNs <= 0n) {
    return 0;
  }

  const scaled = (valueNs * 1_000_000n) / totalNs;

  return Number(scaled) / 10_000;
}

export default function WaterfallTimeline({
  rows,
  totalDurationNs,
}: WaterfallTimelineProps) {
  const [selectedSpanId, setSelectedSpanId] = useState<
    string | null
  >(rows[0]?.spanId ?? null);

  const selectedSpan =
    rows.find((row) => row.spanId === selectedSpanId) ?? null;

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Waterfall Timeline
          </h2>

          <p className="mt-1 text-sm text-slate-400">
            Execution timeline of individual spans
          </p>
        </div>

        <div className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2">
          <span className="text-xs text-slate-400">
            Total duration
          </span>

          <p className="font-mono text-sm text-white">
            {formatDuration(totalDurationNs)}
          </p>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-slate-400">
          No spans available.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#101720]">
          <div className="min-w-[760px] p-4">
            <div className="grid grid-cols-[230px_minmax(280px,1fr)_100px] gap-4 border-b border-slate-800 pb-3 text-xs font-medium uppercase tracking-wider text-slate-500">
              <span>Operation</span>
              <span>Timeline</span>
              <span className="text-right">Duration</span>
            </div>

            <div className="space-y-1 pt-3">
              {rows.map((row) => {
                const left = getPercentage(
                  row.startOffsetNs,
                  totalDurationNs,
                );

                const rawWidth = getPercentage(
                  row.durationNs,
                  totalDurationNs,
                );

                const visibleWidth = Math.min(
                  Math.max(rawWidth, 0.5),
                  Math.max(0, 100 - left),
                );

                const isSelected =
                  selectedSpanId === row.spanId;
                const httpStatus = Number(
                  row.attributes["http.response.status_code"],
                );
                const isError =
                  row.statusCode === "Error" || httpStatus >= 400;

                const barColor =
                  isError
                    ? "bg-rose-500"
                    : row.kind === "Server"
                      ? "bg-blue-500"
                      : "bg-cyan-500";

                return (
                  <button
                    key={row.spanId}
                    type="button"
                    onClick={() =>
                      setSelectedSpanId(row.spanId)
                    }
                    aria-pressed={isSelected}
                    className={`grid w-full grid-cols-[230px_minmax(280px,1fr)_100px] items-center gap-4 rounded-lg px-2 py-3 text-left transition-colors ${
                      isSelected
                        ? "bg-slate-800"
                        : "hover:bg-slate-800/50"
                    }`}
                  >
                    <div
                      className="min-w-0"
                      style={{
                        paddingLeft: `${Math.min(row.depth, 6) * 16}px`,
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${barColor}`}
                        />

                        <span className="truncate text-sm font-medium text-slate-200">
                          {row.name}
                        </span>
                        {isError && (
                          <span className="shrink-0 rounded border border-rose-500/30 bg-rose-500/10 px-1.5 py-0.5 text-[9px] uppercase text-rose-300">
                            Error
                          </span>
                        )}
                      </div>

                      <div className="mt-1 pl-4 text-[11px] text-slate-500">
                        {row.kind}

                        {row.relationshipIssue
                          ? ` · ${row.relationshipIssue}`
                          : ""}
                      </div>
                    </div>

                    <div
                      className="relative h-8 overflow-hidden rounded-md bg-slate-800/70"
                      style={{
                        backgroundImage:
                          "linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px)",
                        backgroundSize: "25% 100%",
                      }}
                    >
                      <div
                        className={`absolute top-1/2 h-3 -translate-y-1/2 rounded-sm ${barColor} ${
                          isSelected ? "brightness-125" : ""
                        }`}
                        style={{
                          left: `${left}%`,
                          width: `${visibleWidth}%`,
                        }}
                      />
                    </div>

                    <span className="text-right font-mono text-xs text-slate-300">
                      {formatDuration(row.durationNs)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 grid grid-cols-5 border-t border-slate-800 pt-3 text-[11px] text-slate-500">
              <span>0%</span>
              <span className="text-center">25%</span>
              <span className="text-center">50%</span>
              <span className="text-center">75%</span>
              <span className="text-right">100%</span>
            </div>
          </div>
        </div>
      )}

      <SpanInspector
        span={selectedSpan}
        onSelectSpan={setSelectedSpanId}
      />
    </section>
  );
}
