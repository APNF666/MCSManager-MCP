const SENSITIVE_KEY_PATTERN =
  /^(api[-_]?key|pass[-_]?word|password|passWordType|salt|secret|ssoSub|ssoClientSecret|rconPassword|openFrpToken|access[-_]?token|refresh[-_]?token|token|authToken|privateKey)$/i;

export const REDACTED = "[REDACTED]";

/**
 * Deeply redact secret-looking fields from Panel API responses before they are
 * sent to the AI client. Tool arguments are never echoed back by this module.
 */
export function redactSecrets<T>(value: T, seen = new WeakSet<object>()): T {
  if (value === null || value === undefined) return value;
  if (typeof value !== "object") return value;
  if (seen.has(value as object)) return "[Circular]" as T;
  seen.add(value as object);

  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item, seen)) as T;
  }

  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      result[key] = item ? REDACTED : item;
    } else {
      result[key] = redactSecrets(item, seen);
    }
  }
  return result as T;
}
