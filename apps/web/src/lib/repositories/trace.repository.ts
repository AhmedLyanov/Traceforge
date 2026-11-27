
import "server-only";

import { clickhouse } from "@/lib/clickhouse";

export interface TraceSpan {
  traceId: string;
  spanId: string;
  parentSpanId: string | null;

  name: string;
  kind: string;
  serviceName: string;

  startTime: string;
  durationNs: string;

  statusCode: string;
  statusMessage: string;

  resourceAttributes: Record<string, string>;
  attributes: Record<string, string>;
}

export class TraceRepository {
  async findSpansByTraceId(
    traceId: string,
  ): Promise<TraceSpan[]> {
    if (!traceId.trim()) {
      throw new Error("Trace ID is required");
    }

    const result = await clickhouse.query({
      query: `
        SELECT
          TraceId AS traceId,
          SpanId AS spanId,
          nullIf(ParentSpanId, '') AS parentSpanId,

          SpanName AS name,
          SpanKind AS kind,
          ServiceName AS serviceName,

          toString(Timestamp) AS startTime,
          toString(Duration) AS durationNs,

          StatusCode AS statusCode,
          StatusMessage AS statusMessage,

          ResourceAttributes AS resourceAttributes,
          SpanAttributes AS attributes

        FROM otel.otel_traces

        WHERE TraceId = {traceId:String}

        ORDER BY Timestamp ASC
      `,
      query_params: {
        traceId,
      },
      format: "JSONEachRow",
    });

    return result.json<TraceSpan>();
  }
}

export const traceRepository = new TraceRepository();
