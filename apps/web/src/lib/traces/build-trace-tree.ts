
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
  const visited = new Set<string>();

  for (const spanId of nodes.keys()) {
    if (visited.has(spanId)) continue;

    const path: string[] = [];
    const pathPositions = new Map<string, number>();
    let currentId: string | null = spanId;

    while (currentId && !visited.has(currentId)) {
      const cycleStart = pathPositions.get(currentId);

      if (cycleStart !== undefined) {
        const cycleIds = path.slice(cycleStart);
        const breakId = [...cycleIds].sort()[0];
        parentIds.set(breakId, null);

        const breakNode = nodes.get(breakId);

        if (!breakNode) {
          throw new Error(`Cycle span not found: ${breakId}`);
        }

        breakNode.relationshipIssue = "cycle";
        cyclicSpanCount++;
        break;
      }

      pathPositions.set(currentId, path.length);
      path.push(currentId);
      currentId = parentIds.get(currentId) ?? null;
    }

    for (const visitedId of path) {
      visited.add(visitedId);
    }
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
  const pendingLevels = [roots];

  while (pendingLevels.length > 0) {
    const items = pendingLevels.pop();

    if (!items) continue;

    items.sort(
      (a, b) =>
        a.startTime.localeCompare(b.startTime) ||
        a.spanId.localeCompare(b.spanId),
    );

    for (const item of items) {
      if (item.children.length > 0) {
        pendingLevels.push(item.children);
      }
    }
  }

  return {
    roots,
    orphanedSpanCount,
    cyclicSpanCount,
  };
}
