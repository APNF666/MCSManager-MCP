export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH";

export interface PanelRequestOptions {
  method: HttpMethod;
  /** Panel route path without the `/api` prefix, e.g. `/files/list`. */
  path: string;
  query?: Record<string, unknown>;
  body?: unknown;
  timeoutMs?: number;
}

export class PanelHttpError extends Error {
  status: number;
  method: string;
  path: string;
  responseBody: string;

  constructor(status: number, method: string, path: string, responseBody: string) {
    const suffix = responseBody ? `: ${responseBody}` : "";
    super(`Panel API ${method} ${path} failed with HTTP ${status}${suffix}`);
    this.name = "PanelHttpError";
    this.status = status;
    this.method = method;
    this.path = path;
    this.responseBody = responseBody;
  }
}

export interface PanelClientOptions {
  baseUrl: string;
  apiKey: string;
  timeoutMs?: number;
}

function serializeQueryValue(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

export function buildQueryString(query: Record<string, unknown> | undefined): string {
  if (!query) return "";
  const parts: string[] = [];
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    const serialized = serializeQueryValue(value);
    if (serialized === undefined) continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(serialized)}`);
  }
  return parts.length ? `?${parts.join("&")}` : "";
}

export class PanelClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;

  constructor(options: PanelClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.apiKey = options.apiKey;
    this.timeoutMs = options.timeoutMs ?? 30000;
  }

  withApiKey(apiKey: string): PanelClient {
    return new PanelClient({
      baseUrl: this.baseUrl,
      apiKey,
      timeoutMs: this.timeoutMs
    });
  }

  async request<T = unknown>(options: PanelRequestOptions): Promise<T> {
    const { method, path, query, body, timeoutMs } = options;
    const url = `${this.baseUrl}/api${path}${buildQueryString(query)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs ?? this.timeoutMs);

    const headers: Record<string, string> = {
      Accept: "application/json, text/plain, */*",
      "x-request-api-key": this.apiKey,
      // Several Panel routes (e.g. /api/auth/) require an AJAX request marker.
      "x-requested-with": "XMLHttpRequest"
    };
    let payload: string | undefined;
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: payload,
        signal: controller.signal
      });
    } catch (error: any) {
      if (error?.name === "AbortError") {
        throw new Error(`Panel API ${method} ${path} timed out after ${timeoutMs ?? this.timeoutMs}ms`);
      }
      throw new Error(`Panel API ${method} ${path} request failed: ${error?.message ?? error}`);
    } finally {
      clearTimeout(timeout);
    }

    const text = await response.text();
    if (!response.ok) {
      throw new PanelHttpError(response.status, method, path, text.slice(0, 1000));
    }
    if (!text) return undefined as T;

    const contentType = response.headers.get("content-type") ?? "";
    const trimmed = text.trim();
    if (
      contentType.includes("application/json") ||
      contentType.includes("+json") ||
      trimmed.startsWith("{") ||
      trimmed.startsWith("[") ||
      trimmed === "true" ||
      trimmed === "false" ||
      trimmed === "null"
    ) {
      try {
        return JSON.parse(text) as T;
      } catch {
        return text as T;
      }
    }
    return text as T;
  }
}
