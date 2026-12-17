import { redactSecrets } from "./redact.js";

export function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const omitted = text.length - maxChars;
  return `${text.slice(0, maxChars)}\n...[truncated ${omitted} chars; total ${text.length} chars]`;
}

export function formatToolResult(data: unknown, maxChars: number): string {
  const safe = redactSecrets(data);
  if (safe === undefined) return "OK";
  if (typeof safe === "string") return truncateText(safe, maxChars);
  let text: string;
  try {
    text = JSON.stringify(safe, null, 2);
  } catch {
    text = String(safe);
  }
  if (text === undefined) text = "OK";
  return truncateText(text, maxChars);
}

export function formatError(error: unknown): string {
  if (error instanceof Error) {
    const extra =
      "responseBody" in error && typeof (error as any).responseBody === "string"
        ? (error as any).responseBody
        : "";
    const base = error.message || error.name;
    return extra && !base.includes(extra) ? `${base} (${extra})` : base;
  }
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}
