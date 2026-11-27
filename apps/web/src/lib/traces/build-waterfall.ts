
import "server-only";

import type { TraceSpanNode } from "@/lib/traces/build-trace-tree";

export interface WaterfallRow {
  traceId: string;
  spanId: string;
  parentSpanId: string | null;

  name: string;
  kind: string;
  serviceName: string;
  statusCode: string;

  startTime: string;
  durationNs: string;

  // Position relative to the beginning of the trace.
  startOffsetNs: string;
  endOffsetNs: string;

  // Nesting level in the trace tree.
  depth: number;

  relationshipIssue?: "missing-parent" | "cycle";
}

export interface WaterfallResult {
  traceStartTime: string;
  totalDurationNs: string;
  totalSpans: number;
  rows: WaterfallRow[];
}

/**
 * Converts ClickHouse DateTime64(9) string into Unix nanoseconds.
 *
 * Example:
 * 2026-11-26 18:51:23.117000000
 *
 * We use BigInt to preserve nanosecond precision.
 */
function timestampToNanoseconds(timestamp: string): bigint {
  const match =
    /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?$/.exec(
      timestamp,
    );

  if (!match) {
    throw new Error(`Invalid ClickHouse timestamp: ${timestamp}`);
  }

  const [
    ,
    year,
    month,
    day,
    hour,
    minute,
    second,
    fraction = "",
  ] = match;

  const numericParts = [
    year,
    month,
    day,
    hour,
    minute,
    second,
  ].map(Number);

  const [y, m, d, h, min, s] = numericParts;

  const epochMilliseconds = Date.UTC(
    y,
    m - 1,
    d,
    h,
    min,
    s,
  );

  if (!Number.isFinite(epochMilliseconds)) {
    throw new Error(`Invalid timestamp: ${timestamp}`);
  }

  const date = new Date(epochMilliseconds);

  // Reject invalid calendar dates instead of silently normalizing them.
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d ||
    date.getUTCHours() !== h ||
    date.getUTCMinutes() !== min ||
    date.getUTCSeconds() !== s
  ) {
    throw new Error(`Invalid timestamp: ${timestamp}`);
  }

  const fractionalNanoseconds = BigInt(
    fraction.padEnd(9, "0") || "0",
  );

  return (
    BigInt(epochMilliseconds) * 1_000_000n +
    fractionalNanoseconds
  );
}

interface InternalRow {
  node: TraceSpanNode;
  depth: number;
  startNs: bigint;
  durationNs: bigint;
  endNs: bigint;
}

/**
 * Converts a hierarchical trace into a flat list
 * suitable for rendering a Waterfall Timeline.
 */
export function buildWaterfall(
  roots: TraceSpanNode[],
): WaterfallResult {
  const internalRows: InternalRow[] = [];

  // 1. Flatten the tree while preserving its hierarchy depth.
  function collect(
    node: TraceSpanNode,
    depth: number,
  ): void {
    const startNs = timestampToNanoseconds(node.startTime);
    const durationNs = BigInt(node.durationNs);

    if (durationNs < 0n) {
      throw new Error(`Invalid span duration: ${node.spanId}`);
    }

    internalRows.push({
      node,
      depth,
      startNs,
      durationNs,
      endNs: startNs + durationNs,
    });

    for (const child of node.children) {
      collect(child, depth + 1);
    }
  }

  for (const root of roots) {
    collect(root, 0);
  }

  // 2. Handle an empty trace.
  if (internalRows.length === 0) {
    return {
      traceStartTime: "",
      totalDurationNs: "0",
      totalSpans: 0,
      rows: [],
    };
  }

  // 3. Find the earliest start and latest end.
  let traceStartNs = internalRows[0].startNs;
  let traceEndNs = internalRows[0].endNs;
  let traceStartTime = internalRows[0].node.startTime;

  for (const row of internalRows) {
    if (row.startNs < traceStartNs) {
      traceStartNs = row.startNs;
      traceStartTime = row.node.startTime;
    }

    if (row.endNs > traceEndNs) {
      traceEndNs = row.endNs;
    }
  }

  // 4. Calculate relative positions for every span.
  const rows: WaterfallRow[] = internalRows.map(
    ({ node, depth, startNs, durationNs, endNs }) => ({
      traceId: node.traceId,
      spanId: node.spanId,
      parentSpanId: node.parentSpanId,

      name: node.name,
      kind: node.kind,
      serviceName: node.serviceName,
      statusCode: node.statusCode,

      startTime: node.startTime,
      durationNs: durationNs.toString(),

      startOffsetNs: (startNs - traceStartNs).toString(),
      endOffsetNs: (endNs - traceStartNs).toString(),

      depth,

      ...(node.relationshipIssue
        ? { relationshipIssue: node.relationshipIssue }
        : {}),
    }),
  );

  return {
    traceStartTime,
    totalDurationNs: (traceEndNs - traceStartNs).toString(),
    totalSpans: rows.length,
    rows,
  };
}
