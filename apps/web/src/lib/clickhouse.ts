
import "server-only";

import { createClient } from "@clickhouse/client";

function getRequiredEnv(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }

  return value;
}

// Reuse the client during Next.js development hot reloads.
const globalForClickHouse = globalThis as typeof globalThis & {
  clickhouseClient?: ReturnType<typeof createClient>;
};

function createClickHouseClient() {
  return createClient({
    url: getRequiredEnv("CLICKHOUSE_URL"),
    username: getRequiredEnv("CLICKHOUSE_USER"),
    password: getRequiredEnv("CLICKHOUSE_PASSWORD"),
  });
}

export const clickhouse =
  globalForClickHouse.clickhouseClient ??
  createClickHouseClient();

if (process.env.NODE_ENV !== "production") {
  globalForClickHouse.clickhouseClient = clickhouse;
}
