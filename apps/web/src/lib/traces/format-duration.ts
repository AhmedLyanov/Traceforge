export function formatDurationNs(value: string): string {
  const nanoseconds = Number(value);

  if (!Number.isFinite(nanoseconds) || nanoseconds < 0) {
    return "N/A";
  }

  if (nanoseconds >= 1_000_000_000) {
    return `${(nanoseconds / 1_000_000_000).toFixed(2)} s`;
  }

  if (nanoseconds >= 1_000_000) {
    return `${(nanoseconds / 1_000_000).toFixed(2)} ms`;
  }

  if (nanoseconds >= 1_000) {
    return `${(nanoseconds / 1_000).toFixed(2)} μs`;
  }

  return `${Math.trunc(nanoseconds)} ns`;
}
