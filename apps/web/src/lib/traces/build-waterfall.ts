
import type { TraceSpanNode } from "@/lib/traces/build-trace-tree";
import type { TraceSpanEvent } from "@/lib/repositories/trace.repository";

export interface WaterfallRow {
  traceId: string;
  spanId: string;
  parentSpanId: string | null;

  name: string;
  kind: string;
  serviceName: string;

  statusCode: string;
  statusMessage: string;

  startTime: string;
  durationNs: string;

  startOffsetNs: string;
  endOffsetNs: string;

  depth: number;

  resourceAttributes: Record<string, string>;
  attributes: Record<string, string>;
  events: TraceSpanEvent[];

  relationshipIssue?: "missing-parent" | "cycle";
}

export interface WaterfallResult {
  traceStartTime: string;
  totalDurationNs: string;
  totalSpans: number;
  rows: WaterfallRow[];
}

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

  const [y, m, d, h, min, s] = [
    year,
    month,
    day,
    hour,
    minute,
    second,
  ].map(Number);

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

export function buildWaterfall(
  roots: TraceSpanNode[],
): WaterfallResult {
  const internalRows: InternalRow[] = [];
  const pendingNodes = roots
    .slice()
    .reverse()
    .map((node) => ({ node, depth: 0 }));

  while (pendingNodes.length > 0) {
    const current = pendingNodes.pop();

    if (!current) continue;

    const { node, depth } = current;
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

    for (let index = node.children.length - 1; index >= 0; index--) {
      pendingNodes.push({
        node: node.children[index],
        depth: depth + 1,
      });
    }
  }

  if (internalRows.length === 0) {
    return {
      traceStartTime: "",
      totalDurationNs: "0",
      totalSpans: 0,
      rows: [],
    };
  }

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

  const rows: WaterfallRow[] = internalRows.map(
    ({ node, depth, startNs, durationNs, endNs }) => ({
      traceId: node.traceId,
      spanId: node.spanId,
      parentSpanId: node.parentSpanId,

      name: node.name,
      kind: node.kind,
      serviceName: node.serviceName,

      statusCode: node.statusCode,
      statusMessage: node.statusMessage,

      startTime: node.startTime,
      durationNs: durationNs.toString(),

      startOffsetNs: (startNs - traceStartNs).toString(),
      endOffsetNs: (endNs - traceStartNs).toString(),

      depth,

      resourceAttributes: node.resourceAttributes,
      attributes: node.attributes,
      events: node.events,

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
