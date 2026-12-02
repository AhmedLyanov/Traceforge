import { NextResponse } from "next/server";

import { traceRepository } from "@/lib/repositories/trace.repository";
import { logServerError } from "@/lib/server/log-error";

export async function GET() {
  try {
    const services = await traceRepository.findServices();
    return NextResponse.json({ services });
  } catch (error) {
    logServerError("[Services API]", error);
    return NextResponse.json(
      { error: "Failed to retrieve services" },
      { status: 500 },
    );
  }
}
