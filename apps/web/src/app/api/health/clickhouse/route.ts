
import { NextResponse } from "next/server";
import { clickhouse } from "@/lib/clickhouse";
import { logServerError } from "@/lib/server/log-error";

export async function GET() {
  const startedAt = Date.now();

  try {
    const resultSet = await clickhouse.query({
      query: "SELECT 1 AS result",
      format: "JSONEachRow",
    });

    const rows = await resultSet.json<{ result: number }>();

    if (rows[0]?.result !== 1) {
      throw new Error("Unexpected ClickHouse response");
    }

    return NextResponse.json({
      status: "ok",
      service: "traceforge-web",
      dependencies: {
        clickhouse: "connected",
      },
      latencyMs: Date.now() - startedAt,
    });
  } catch (error) {
    logServerError("[ClickHouse Health Check]", error);

    return NextResponse.json(
      {
        status: "error",
        service: "traceforge-web",
        dependencies: {
          clickhouse: "disconnected",
        },
      },
      { status: 503 },
    );
  }
}
