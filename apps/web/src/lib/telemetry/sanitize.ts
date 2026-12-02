const SENSITIVE_ATTRIBUTE_PATTERN =
  /authorization|cookie|password|passwd|secret|token|api[_-]?key|access[_-]?key|credential|connection[_-]?string|private[_-]?key|jwt/i;

const TEXT_REDACTIONS: Array<[RegExp, string]> = [
  [/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/-]+=*/gi, "$1 [REDACTED]"],
  [
    /([?&](?:access_token|refresh_token|id_token|token|api[_-]?key|client_secret|password|secret|signature|jwt)=)[^&#\s]*/gi,
    "$1[REDACTED]",
  ],
  [
    /((?:"|')?(?:password|passwd|secret|token|api[_-]?key|access[_-]?key|authorization|cookie|private[_-]?key|jwt)(?:"|')?\s*[:=]\s*["']?)[^,\s;"'}]+/gi,
    "$1[REDACTED]",
  ],
  [
    /(https?:\/\/[^/\s?#:]+:)[^@\s/]+@/gi,
    "$1[REDACTED]@",
  ],
];

export function sanitizeTelemetryText(value: unknown): string {
  let text = String(value ?? "");

  for (const [pattern, replacement] of TEXT_REDACTIONS) {
    text = text.replace(pattern, replacement);
  }

  return text;
}

export function sanitizeTelemetryAttributes(
  attributes: Record<string, unknown> | null | undefined,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(attributes ?? {}).map(([key, value]) => [
      sanitizeTelemetryText(key),
      SENSITIVE_ATTRIBUTE_PATTERN.test(key)
        ? "[REDACTED]"
        : sanitizeTelemetryText(value),
    ]),
  );
}
