
"use client";

import { useState } from "react";

export interface InspectorEvent {
  timestamp: string;
  name: string;
  attributes: Record<string, string>;
}

export interface SpanInspectorData {
  traceId: string;
  spanId: string;
  parentSpanId: string | null;

  name: string;
  kind: string;
  serviceName: string;

  statusCode: string;
  statusMessage: string;

  startTime: string;
  startOffsetNs: string;
  durationNs: string;

  resourceAttributes: Record<string, string>;
  attributes: Record<string, string>;
  events: InspectorEvent[];
}

type InspectorTab =
  | "overview"
  | "attributes"
  | "resource"
  | "events";

interface SpanInspectorProps {
  span: SpanInspectorData | null;
  onSelectSpan: (spanId: string) => void;
}

function formatTimestamp(value: string): string {
  if (!value) return "Unavailable";
  return value.replace("T", " ");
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

function AttributeList({
  attributes,
}: {
  attributes: Record<string, string>;
}) {
  const entries = Object.entries(attributes);

  if (entries.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-slate-500">
        No attributes recorded.
      </p>
    );
  }

  return (
    <div className="divide-y divide-slate-800">
      {entries.map(([key, value]) => (
        <div
          key={key}
          className="grid gap-2 py-3 sm:grid-cols-[minmax(180px,0.8fr)_minmax(0,1.2fr)]"
        >
          <span className="break-all font-mono text-xs text-slate-400">
            {key}
          </span>

          <span className="break-all text-sm text-slate-200">
            {value}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function SpanInspector({
  span,
  onSelectSpan,
}: SpanInspectorProps) {
  const [activeTab, setActiveTab] =
    useState<InspectorTab>("overview");

  if (!span) {
    return (
      <section className="rounded-xl border border-slate-800 bg-[#101720] p-8 text-center">
        <p className="text-sm text-slate-400">
          Select a span to inspect its details.
        </p>
      </section>
    );
  }

  const tabs: { id: InspectorTab; label: string; count?: number }[] = [
    { id: "overview", label: "Overview" },
    {
      id: "attributes",
      label: "Attributes",
      count: Object.keys(span.attributes).length,
    },
    {
      id: "resource",
      label: "Resource",
      count: Object.keys(span.resourceAttributes).length,
    },
    {
      id: "events",
      label: "Events",
      count: span.events.length,
    },
  ];

  const httpStatusCode = Number(
    span.attributes["http.response.status_code"],
  );
  const isError =
    span.statusCode === "Error" || httpStatusCode >= 400;
  const parentSpanId = span.parentSpanId;
  const statusLabel =
    span.statusCode === "Error"
      ? span.statusCode
      : httpStatusCode >= 400
        ? `HTTP ${httpStatusCode}`
        : span.statusCode;

  return (
    <section className="overflow-hidden rounded-xl border border-slate-800 bg-[#101720]">
      <div className="border-b border-slate-800 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Selected span
            </p>

            <h3 className="mt-2 break-words text-lg font-semibold text-white">
              {span.name}
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              {span.serviceName}
            </p>
          </div>

          <span
            className={`rounded-md border px-2.5 py-1 text-xs ${
              isError
                ? "border-rose-500/30 bg-rose-500/10 text-rose-400"
                : "border-slate-700 bg-slate-800 text-slate-300"
            }`}
          >
            {statusLabel}
          </span>
        </div>

        <div className="mt-5 flex flex-wrap gap-1 border-b border-slate-800">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`border-b-2 px-3 py-2.5 text-xs transition ${
                activeTab === tab.id
                  ? "border-blue-500 text-white"
                  : "border-transparent text-slate-500 hover:text-slate-200"
              }`}
            >
              {tab.label}

              {tab.count !== undefined && (
                <span className="ml-1.5 text-slate-500">
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="p-5">
        {activeTab === "overview" && (
          <div className="space-y-5">
            {span.statusMessage && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4">
                <p className="text-xs font-medium text-rose-400">
                  Status message
                </p>

                <p className="mt-2 break-words text-sm text-rose-200">
                  {span.statusMessage}
                </p>
              </div>
            )}

            <div className="grid gap-5 sm:grid-cols-2">
              <InfoField label="Span ID" value={span.spanId} />

              <div>
                <p className="text-xs text-slate-500">Parent Span ID</p>
                {parentSpanId ? (
                  <button
                    type="button"
                    onClick={() => onSelectSpan(parentSpanId)}
                    className="mt-1 break-all text-left font-mono text-xs text-blue-400 hover:text-blue-300"
                  >
                    {parentSpanId}
                  </button>
                ) : (
                  <p className="mt-1 text-sm text-slate-200">Root span</p>
                )}
              </div>

              <InfoField label="Span kind" value={span.kind} />

              <InfoField
                label="Service"
                value={span.serviceName}
              />

              <InfoField
                label="Start time"
                value={formatTimestamp(span.startTime)}
              />

              <InfoField
                label="Start offset"
                value={formatDuration(span.startOffsetNs)}
              />

              <InfoField
                label="Duration"
                value={formatDuration(span.durationNs)}
              />

              <InfoField
                label="Events"
                value={String(span.events.length)}
              />
            </div>
          </div>
        )}

        {activeTab === "attributes" && (
          <div>
            <div className="mb-3">
              <h4 className="text-sm font-medium text-white">
                Span Attributes
              </h4>

              <p className="mt-1 text-xs text-slate-500">
                Data attached to this specific operation.
              </p>
            </div>

            <AttributeList attributes={span.attributes} />
          </div>
        )}

        {activeTab === "resource" && (
          <div>
            <div className="mb-3">
              <h4 className="text-sm font-medium text-white">
                Resource Attributes
              </h4>

              <p className="mt-1 text-xs text-slate-500">
                Information about the process and service that produced this span.
              </p>
            </div>

            <AttributeList
              attributes={span.resourceAttributes}
            />
          </div>
        )}

        {activeTab === "events" && (
          <div className="space-y-4">
            {span.events.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No events recorded for this span.
              </p>
            ) : (
              span.events.map((event, index) => {
                const isException = event.name === "exception";

                return (
                  <article
                    key={`${event.name}-${index}`}
                    className="rounded-lg border border-slate-800 bg-slate-900/60 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            isException
                              ? "bg-rose-500"
                              : "bg-blue-500"
                          }`}
                        />

                        <h4 className="text-sm font-medium text-white">
                          {event.name}
                        </h4>
                      </div>

                      <span className="font-mono text-[10px] text-slate-500">
                        {formatTimestamp(event.timestamp)}
                      </span>
                    </div>

                    {isException && (
                      <div className="mt-4 space-y-2">
                        {event.attributes["exception.type"] && (
                          <InfoField
                            label="Exception type"
                            value={event.attributes["exception.type"]}
                          />
                        )}

                        {event.attributes["exception.message"] && (
                          <div>
                            <p className="text-xs text-slate-500">
                              Exception message
                            </p>

                            <p className="mt-1 break-words text-sm text-rose-300">
                              {event.attributes["exception.message"]}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    <details className="mt-4">
                      <summary className="cursor-pointer text-xs text-slate-400 hover:text-white">
                        View event attributes
                      </summary>

                      <div className="mt-3">
                        <AttributeList
                          attributes={event.attributes}
                        />
                      </div>
                    </details>
                  </article>
                );
              })
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function InfoField({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-slate-500">{label}</p>

      <p className="mt-1 break-all font-mono text-xs text-slate-300">
        {value || "—"}
      </p>
    </div>
  );
}
