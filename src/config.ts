export type TransportMode = "stdio" | "http";

export interface AppConfig {
  panelUrl: string;
  /** Static Panel API key. Required for stdio; optional fallback for HTTP. */
  apiKey: string;
  timeoutMs: number;
  maxOutputChars: number;
  readonly: boolean;
  allowDestructive: boolean;
  /** Optional allow-list of tool names. Empty/undefined means all tools. */
  tools?: Set<string>;
  httpHost: string;
  httpPort: number;
  debug: boolean;
}

export interface CliOptions {
  panelUrl?: string;
  apiKey?: string;
  timeoutMs?: number;
  maxOutputChars?: number;
  readonly?: boolean;
  allowDestructive?: boolean;
  tools?: string;
  httpHost?: string;
  httpPort?: number;
  debug?: boolean;
}

function parseBool(value: string | undefined, fallback = false): boolean {
  if (value === undefined || value === "") return fallback;
  const normalized = value.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  throw new Error(`Invalid boolean value: ${value}`);
}

function parseIntOption(value: string | undefined, name: string): number | undefined {
  if (value === undefined || value === "") return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || !Number.isInteger(parsed)) {
    throw new Error(`Invalid ${name}: ${value}`);
  }
  return parsed;
}

export function parseCliOptions(argv: string[]): CliOptions {
  const options: CliOptions = {};
  const valueFlags = new Set([
    "--panel-url",
    "--api-key",
    "--timeout-ms",
    "--max-output-chars",
    "--tools",
    "--http-host",
    "--http-port"
  ]);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === undefined) continue;
    if (arg === "--readonly") {
      options.readonly = true;
      continue;
    }
    if (arg === "--allow-destructive") {
      options.allowDestructive = true;
      continue;
    }
    if (arg === "--debug") {
      options.debug = true;
      continue;
    }
    if (valueFlags.has(arg)) {
      const value = argv[++i];
      if (value === undefined) throw new Error(`Missing value for ${arg}`);
      switch (arg) {
        case "--panel-url":
          options.panelUrl = value;
          break;
        case "--api-key":
          options.apiKey = value;
          break;
        case "--timeout-ms":
          options.timeoutMs = parseIntOption(value, "timeout-ms");
          break;
        case "--max-output-chars":
          options.maxOutputChars = parseIntOption(value, "max-output-chars");
          break;
        case "--tools":
          options.tools = value;
          break;
        case "--http-host":
          options.httpHost = value;
          break;
        case "--http-port":
          options.httpPort = parseIntOption(value, "http-port");
          break;
      }
      continue;
    }
    if (arg.startsWith("--")) {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  return options;
}

function normalizePanelUrl(raw: string): string {
  let url: string;
  try {
    url = new URL(raw).toString();
  } catch {
    throw new Error(`Invalid panel URL: ${raw}`);
  }
  const parsed = new URL(url);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Panel URL must use http or https: ${raw}`);
  }
  return url.replace(/\/+$/, "");
}

export function loadConfig(mode: TransportMode, argv: string[] = []): AppConfig {
  const cli = parseCliOptions(argv);
  const env = process.env;

  const panelUrlRaw = cli.panelUrl ?? env.MCSM_PANEL_URL;
  if (!panelUrlRaw) {
    throw new Error("MCSM_PANEL_URL (or --panel-url) is required, e.g. http://127.0.0.1:23333");
  }
  const panelUrl = normalizePanelUrl(panelUrlRaw);

  const apiKey = cli.apiKey ?? env.MCSM_API_KEY ?? "";
  if (mode === "stdio" && !apiKey) {
    throw new Error("MCSM_API_KEY (or --api-key) is required for stdio transport");
  }

  const toolsRaw = cli.tools ?? env.MCSM_TOOLS;
  const tools =
    toolsRaw && toolsRaw.trim()
      ? new Set(
          toolsRaw
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
        )
      : undefined;

  const timeoutMs = cli.timeoutMs ?? parseIntOption(env.MCSM_TIMEOUT_MS, "MCSM_TIMEOUT_MS") ?? 30000;
  const maxOutputChars =
    cli.maxOutputChars ??
    parseIntOption(env.MCSM_MAX_OUTPUT_CHARS, "MCSM_MAX_OUTPUT_CHARS") ??
    20000;

  return {
    panelUrl,
    apiKey,
    timeoutMs: timeoutMs > 0 ? timeoutMs : 30000,
    maxOutputChars: maxOutputChars > 0 ? maxOutputChars : 20000,
    readonly: cli.readonly ?? parseBool(env.MCSM_READONLY, false),
    allowDestructive: cli.allowDestructive ?? parseBool(env.MCSM_ALLOW_DESTRUCTIVE, false),
    tools,
    httpHost: cli.httpHost ?? env.MCSM_HTTP_HOST ?? "127.0.0.1",
    httpPort: cli.httpPort ?? parseIntOption(env.MCSM_HTTP_PORT, "MCSM_HTTP_PORT") ?? 3100,
    debug: cli.debug ?? parseBool(env.MCSM_DEBUG, false)
  };
}
