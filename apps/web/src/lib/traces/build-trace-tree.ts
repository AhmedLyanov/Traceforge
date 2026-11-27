
import type { TraceSpan } from "@/lib/repositories/trace.repository";

export interface TraceSpanNode extends TraceSpan {
  children: TraceSpanNode[];
  relationshipIssue?: "missing-parent" | "cycle";
}

interface BuildTraceTreeResult {
  roots: TraceSpanNode[];
  orphanedSpanCount: number;
  cyclicSpanCount: number;
}

export function buildTraceTree(
  spans: TraceSpan[],
): BuildTraceTreeResult {
  const nodes = new Map<string, TraceSpanNode>();
  const parentIds = new Map<string, string | null>();

  // 1. Create a node for every span.
  for (const span of spans) {
    if (nodes.has(span.spanId)) {
      throw new Error(`Duplicate SpanId: ${span.spanId}`);
    }

    nodes.set(span.spanId, {
      ...span,
      children: [],
    });

    parentIds.set(span.spanId, span.parentSpanId);
  }

  let orphanedSpanCount = 0;
  let cyclicSpanCount = 0;

  // 2. Handle spans whose parent is missing.
  for (const node of nodes.values()) {
    const parentId = parentIds.get(node.spanId);

    if (parentId && !nodes.has(parentId)) {
      parentIds.set(node.spanId, null);
      node.relationshipIssue = "missing-parent";
      orphanedSpanCount++;
    }
  }

  // 3. Detect and break circular parent relationships.
  const states = new Map<string, "visiting" | "visited">();
  const path: string[] = [];

  function visit(spanId: string): void {
    const state = states.get(spanId);

    if (state === "visited") return;

    if (state === "visiting") {
      const cycleStart = path.lastIndexOf(spanId);
      const cycleIds = path.slice(cycleStart);

      // Break the cycle at a deterministic node.
      const breakId = [...cycleIds].sort()[0];

      parentIds.set(breakId, null);

      const breakNode = nodes.get(breakId)!;
      breakNode.relationshipIssue = "cycle";

      cyclicSpanCount++;
      return;
    }

    states.set(spanId, "visiting");
    path.push(spanId);

    const parentId = parentIds.get(spanId);

    if (parentId) {
      visit(parentId);
    }

    path.pop();
    states.set(spanId, "visited");
  }

  for (const spanId of nodes.keys()) {
    visit(spanId);
  }

  // 4. Connect children to their parents.
  const roots: TraceSpanNode[] = [];

  for (const node of nodes.values()) {
    const parentId = parentIds.get(node.spanId);

    if (!parentId) {
      roots.push(node);
      continue;
    }

    const parent = nodes.get(parentId);

    if (!parent) {
      throw new Error(`Parent span not found: ${parentId}`);
    }

    parent.children.push(node);
  }

  // 5. Sort every level by start time.
  function sortChildren(items: TraceSpanNode[]): void {
    items.sort(
      (a, b) =>
        a.startTime.localeCompare(b.startTime) ||
        a.spanId.localeCompare(b.spanId),
    );

    for (const item of items) {
      sortChildren(item.children);
    }
  }

  sortChildren(roots);

  return {
    roots,
    orphanedSpanCount,
    cyclicSpanCount,
  };
}
