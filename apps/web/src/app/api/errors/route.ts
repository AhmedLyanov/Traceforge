import { connection, NextResponse } from "next/server";

import { traceRepository } from "@/lib/repositories/trace.repository";
import { logServerError } from "@/lib/server/log-error";

export async function GET(request: Request) {
  await connection();
  const requestedLimit = Number(
    new URL(request.url).searchParams.get("limit") ?? 100,
  );

  if (
    !Number.isInteger(requestedLimit) ||
    requestedLimit < 1 ||
    requestedLimit > 500
  ) {
    return NextResponse.json(
      { error: "Limit must be between 1 and 500" },
      { status: 400 },
    );
  }

  try {
    const errors =
      await traceRepository.findErrorGroups(requestedLimit);
    return NextResponse.json({ errors });
  } catch (error) {
    logServerError("[Errors API]", error);
    return NextResponse.json(
      { error: "Failed to retrieve errors" },
      { status: 500 },
    );
  }
}
