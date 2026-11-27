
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

export interface TraceListItem {
  traceId: string;
  serviceName: string;
  rootSpanName: string;
  httpMethod: string;
  httpRoute: string;
  httpStatusCode: string;
  startedAt: string;
  durationNs: string;
  totalSpans: string;
}

export interface TraceSearchFilters {
  page: number;
  limit: number;
  search: string;
  serviceName: string;
  httpMethod: string;
  status: string;
  minDurationMs: number;
  includeHealthChecks: boolean;
}

export interface TraceSearchResult {
  traces: TraceListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export class TraceRepository {
  async findSpansByTraceId(traceId: string): Promise<TraceSpan[]> {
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

  async findServiceNames(): Promise<string[]> {
    const result = await clickhouse.query({
      query: `
        SELECT DISTINCT
          ServiceName AS serviceName

        FROM otel.otel_traces

        WHERE ServiceName != ''

        ORDER BY serviceName ASC

        LIMIT 100
      `,
      format: "JSONEachRow",
    });

    const rows = await result.json<{ serviceName: string }>();

    return rows.map((row) => row.serviceName);
  }

  async searchTraces(
    filters: TraceSearchFilters,
  ): Promise<TraceSearchResult> {
    const pageSize = Math.min(
      Math.max(Math.floor(filters.limit), 1),
      100,
    );

    const requestedPage = Math.min(
      Math.max(Math.floor(filters.page), 1),
      1_000_000,
    );

    const cte = `
      WITH grouped_traces AS (
        SELECT
          TraceId AS traceId,

          argMaxIf(
            ServiceName,
            Timestamp,
            ParentSpanId = ''
          ) AS serviceName,

          argMaxIf(
            SpanName,
            Timestamp,
            ParentSpanId = ''
          ) AS rootSpanName,

          argMaxIf(
            SpanAttributes['http.request.method'],
            Timestamp,
            ParentSpanId = ''
          ) AS httpMethod,

          argMaxIf(
            SpanAttributes['url.path'],
            Timestamp,
            ParentSpanId = ''
          ) AS httpRoute,

          argMaxIf(
            SpanAttributes['http.response.status_code'],
            Timestamp,
            ParentSpanId = ''
          ) AS httpStatusCode,

          min(Timestamp) AS startedAtRaw,

          toString(min(Timestamp)) AS startedAt,

          max(
            toUnixTimestamp64Nano(Timestamp)
            + toInt64(Duration)
          )
          - min(toUnixTimestamp64Nano(Timestamp)) AS durationNsRaw,

          count() AS totalSpans

        FROM otel.otel_traces

        GROUP BY TraceId

        HAVING
          {includeHealthChecks:UInt8} = 1
          OR countIf(
            ParentSpanId = ''
            AND SpanAttributes['url.path'] = '/health'
          ) = 0
      )
    `;

    const where = `
      WHERE
        (
          {search:String} = ''
          OR positionCaseInsensitive(
            concat(
              traceId,
              ' ',
              serviceName,
              ' ',
              rootSpanName,
              ' ',
              httpMethod,
              ' ',
              httpRoute
            ),
            {search:String}
          ) > 0
        )

        AND (
          {serviceName:String} = ''
          OR serviceName = {serviceName:String}
        )

        AND (
          {httpMethod:String} = ''
          OR httpMethod = {httpMethod:String}
        )

        AND (
          {status:String} = 'all'

          OR (
            {status:String} = 'success'
            AND toInt32OrZero(httpStatusCode) >= 200
            AND toInt32OrZero(httpStatusCode) < 400
          )

          OR (
            {status:String} = 'error'
            AND toInt32OrZero(httpStatusCode) >= 400
          )

          OR httpStatusCode = {status:String}
        )

        AND (
          {minDurationMs:Float64} = 0
          OR durationNsRaw >= {minDurationMs:Float64} * 1000000
        )
    `;

    const queryParams = {
      search: filters.search.trim(),
      serviceName: filters.serviceName,
      httpMethod: filters.httpMethod,
      status: filters.status,
      minDurationMs: filters.minDurationMs,
      includeHealthChecks: filters.includeHealthChecks ? 1 : 0,
    };

    const countResult = await clickhouse.query({
      query: `
        ${cte}

        SELECT count() AS total

        FROM grouped_traces

        ${where}
      `,
      query_params: queryParams,
      format: "JSONEachRow",
    });

    const countRows = await countResult.json<{ total: string }>();

    const total = Number(countRows[0]?.total ?? 0);

    const totalPages = Math.max(
      1,
      Math.ceil(total / pageSize),
    );

    const page = Math.min(requestedPage, totalPages);
    const offset = (page - 1) * pageSize;

    const dataResult = await clickhouse.query({
      query: `
        ${cte}

        SELECT
          traceId,
          serviceName,
          rootSpanName,
          httpMethod,
          httpRoute,
          httpStatusCode,
          startedAt,
          toString(durationNsRaw) AS durationNs,
          toString(totalSpans) AS totalSpans

        FROM grouped_traces

        ${where}

        ORDER BY startedAtRaw DESC

        LIMIT {limit:UInt32}
        OFFSET {offset:UInt64}
      `,
      query_params: {
        ...queryParams,
        limit: pageSize,
        offset,
      },
      format: "JSONEachRow",
    });

    const traces = await dataResult.json<TraceListItem>();

    return {
      traces,
      total,
      page,
      limit: pageSize,
      totalPages,
    };
  }
}

export const traceRepository = new TraceRepository();
