import "server-only";

export function logServerError(
  context: string,
  error: unknown,
): void {
  const errorType =
    error instanceof Error ? error.name : "UnknownError";
  console.error(context, errorType);
}
