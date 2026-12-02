
import "server-only";

import { clickhouse } from "@/lib/clickhouse";
import {
  sanitizeTelemetryAttributes,
  sanitizeTelemetryText,
} from "@/lib/telemetry/sanitize";
import {
  buildTraceSearchResult,
  resolveTracePagination,
} from "@/lib/traces/trace-search";

export interface TraceSpanEvent {
  timestamp: string;
  name: string;
  attributes: Record<string, string>;
}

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
  events: TraceSpanEvent[];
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

export interface ServiceSummary {
  serviceName: string;
  totalTraces: number;
  totalSpans: number;
  errorCount: number;
  averageDurationNs: string;
  lastSeen: string;
}

export interface ErrorGroup {
  category: "exception" | "span" | "http";
  errorType: string;
  message: string;
  serviceName: string;
  occurrences: number;
  latestOccurrence: string;
  representativeTraceId: string;
}

interface ClickHouseTraceSpanRow
  extends Omit<TraceSpan, "events"> {
  eventTimestamps: string[];
  eventNames: string[];
  eventAttributes: Record<string, string>[];
}

export class TraceRepository {
  /**
   * Retrieve all spans belonging to a specific trace.
   */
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
          SpanAttributes AS attributes,

          Events.Timestamp AS eventTimestamps,
          Events.Name AS eventNames,
          Events.Attributes AS eventAttributes

        FROM otel.otel_traces

        WHERE TraceId = {traceId:String}

        ORDER BY Timestamp ASC
      `,
      query_params: {
        traceId,
      },
      format: "JSONEachRow",
    });

    const rows = await result.json<ClickHouseTraceSpanRow>();

    return rows.map((row) => {
      const eventCount = Math.max(
        row.eventNames?.length ?? 0,
        row.eventTimestamps?.length ?? 0,
        row.eventAttributes?.length ?? 0,
      );

      const events: TraceSpanEvent[] = Array.from(
        { length: eventCount },
        (_, index) => ({
          timestamp: row.eventTimestamps?.[index] ?? "",
          name: sanitizeTelemetryText(
            row.eventNames?.[index] ?? "Unknown event",
          ),
          attributes: sanitizeTelemetryAttributes(
            row.eventAttributes?.[index],
          ),
        }),
      );

      return {
        traceId: row.traceId,
        spanId: row.spanId,
        parentSpanId: row.parentSpanId,

        name: sanitizeTelemetryText(row.name),
        kind: sanitizeTelemetryText(row.kind),
        serviceName: sanitizeTelemetryText(row.serviceName),

        startTime: row.startTime,
        durationNs: row.durationNs,

        statusCode: row.statusCode,
        statusMessage: sanitizeTelemetryText(row.statusMessage),

        resourceAttributes: sanitizeTelemetryAttributes(
          row.resourceAttributes,
        ),
        attributes: sanitizeTelemetryAttributes(row.attributes),
        events,
      };
    });
  }

  /**
   * Retrieve available service names for Explorer filters.
   */
  async findServiceNames(): Promise<string[]> {
    const result = await clickhouse.query({
      query: `
        SELECT DISTINCT
          ServiceName AS serviceName

        FROM otel.otel_traces

        WHERE ServiceName != ''

        ORDER BY serviceName ASC
      `,
      format: "JSONEachRow",
    });

    const rows = await result.json<{ serviceName: string }>();

    return rows.map((row) =>
      sanitizeTelemetryText(row.serviceName),
    );
  }

  async findServices(serviceName?: string): Promise<ServiceSummary[]> {
    const serviceFilter =
      serviceName === undefined
        ? ""
        : "AND ServiceName = {serviceName:String}";

    const result = await clickhouse.query({
      query: `
        SELECT
          ServiceName AS serviceName,
          uniqExact(TraceId) AS totalTraces,
          count() AS totalSpans,
          uniqExactIf(
            TraceId,
            StatusCode = 'Error'
            OR arrayExists(
              eventName -> eventName = 'exception',
              Events.Name
            )
            OR (
              ParentSpanId = ''
              AND toInt32OrZero(
                SpanAttributes['http.response.status_code']
              ) >= 400
            )
          ) AS errorCount,
          toString(ifNull(
            avgIf(
              toFloat64(Duration),
              SpanKind = 'Server' OR ParentSpanId = ''
            ),
            0
          )) AS averageDurationNs,
          toString(max(Timestamp)) AS lastSeen
        FROM otel.otel_traces
        WHERE ServiceName != ''
        ${serviceFilter}
        GROUP BY ServiceName
        ORDER BY totalTraces DESC, serviceName ASC
      `,
      query_params:
        serviceName === undefined ? undefined : { serviceName },
      format: "JSONEachRow",
    });

    const rows = await result.json<
      Omit<
        ServiceSummary,
        "totalTraces" | "totalSpans" | "errorCount"
      > & {
        totalTraces: string;
        totalSpans: string;
        errorCount: string;
      }
    >();

    return rows.map((row) => ({
      serviceName: sanitizeTelemetryText(row.serviceName),
      totalTraces: Number(row.totalTraces),
      totalSpans: Number(row.totalSpans),
      errorCount: Number(row.errorCount),
      averageDurationNs: row.averageDurationNs || "0",
      lastSeen: row.lastSeen,
    }));
  }

  async findServiceSummary(
    serviceName: string,
  ): Promise<ServiceSummary | null> {
    return (await this.findServices(serviceName))[0] ?? null;
  }

  async findErrorGroups(limit = 100): Promise<ErrorGroup[]> {
    const result = await clickhouse.query({
      query: `
        WITH error_records AS (
          SELECT
            TraceId AS traceId,
            ServiceName AS serviceName,
            'exception' AS category,
            if(
              empty(eventAttributes['exception.type']),
              'Exception',
              eventAttributes['exception.type']
            ) AS errorType,
            if(
              empty(eventAttributes['exception.message']),
              'Exception event without a message',
              eventAttributes['exception.message']
            ) AS message,
            eventTimestamp AS occurrenceTime
          FROM otel.otel_traces
          ARRAY JOIN
            Events.Name AS eventName,
            Events.Timestamp AS eventTimestamp,
            Events.Attributes AS eventAttributes
          WHERE eventName = 'exception'

          UNION ALL

          SELECT
            TraceId AS traceId,
            ServiceName AS serviceName,
            'span' AS category,
            'Span status error' AS errorType,
            if(
              empty(StatusMessage),
              'Span marked as error',
              StatusMessage
            ) AS message,
            Timestamp AS occurrenceTime
          FROM otel.otel_traces
          WHERE
            StatusCode = 'Error'
            AND NOT arrayExists(
              eventName -> eventName = 'exception',
              Events.Name
            )

          UNION ALL

          SELECT
            TraceId AS traceId,
            ServiceName AS serviceName,
            'http' AS category,
            concat('HTTP ', toString(statusCode)) AS errorType,
            concat(
              'HTTP ',
              toString(statusCode),
              if(empty(route), '', concat(' ', route))
            ) AS message,
            Timestamp AS occurrenceTime
          FROM (
            SELECT
              TraceId,
              ServiceName,
              Timestamp,
              toInt32OrZero(
                SpanAttributes['http.response.status_code']
              ) AS statusCode,
              SpanAttributes['url.path'] AS route
            FROM otel.otel_traces
            WHERE ParentSpanId = ''
          )
          WHERE statusCode >= 400
        )
        SELECT
          category,
          errorType,
          message,
          serviceName,
          count() AS occurrences,
          toString(max(occurrenceTime)) AS latestOccurrence,
          argMax(
            traceId,
            tuple(occurrenceTime, traceId)
          ) AS representativeTraceId
        FROM error_records
        GROUP BY category, errorType, message, serviceName
        ORDER BY
          occurrences DESC,
          latestOccurrence DESC,
          serviceName ASC,
          errorType ASC,
          message ASC
        LIMIT {limit:UInt32}
      `,
      query_params: {
        limit: Math.min(Math.max(Math.floor(limit), 1), 500),
      },
      format: "JSONEachRow",
    });

    const rows = await result.json<
      Omit<ErrorGroup, "occurrences"> & {
        occurrences: string;
      }
    >();

    return rows.map((row) => ({
      category: row.category,
      errorType: sanitizeTelemetryText(row.errorType),
      message: sanitizeTelemetryText(row.message),
      serviceName: sanitizeTelemetryText(row.serviceName),
      occurrences: Number(row.occurrences),
      latestOccurrence: row.latestOccurrence,
      representativeTraceId: row.representativeTraceId,
    }));
  }

  /**
   * Search and paginate traces.
   * Filtering and aggregation happen inside ClickHouse.
   */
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

          countIf(StatusCode = 'Error') > 0 AS hasErrorSpan,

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
            AND (
              toInt32OrZero(httpStatusCode) >= 400
              OR hasErrorSpan
            )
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

    const pagination = resolveTracePagination(
      total,
      requestedPage,
      pageSize,
    );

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

        ORDER BY startedAtRaw DESC, traceId DESC

        LIMIT {limit:UInt32}
        OFFSET {offset:UInt64}
      `,
      query_params: {
        ...queryParams,
        limit: pageSize,
        offset: pagination.offset,
      },
      format: "JSONEachRow",
    });

    const traces = (
      await dataResult.json<TraceListItem>()
    ).map((trace) => ({
      ...trace,
      serviceName: sanitizeTelemetryText(trace.serviceName),
      rootSpanName: sanitizeTelemetryText(trace.rootSpanName),
      httpMethod: sanitizeTelemetryText(trace.httpMethod),
      httpRoute: sanitizeTelemetryText(trace.httpRoute),
    }));

    return buildTraceSearchResult(traces, total, pagination);
  }
}

export const traceRepository = new TraceRepository();
