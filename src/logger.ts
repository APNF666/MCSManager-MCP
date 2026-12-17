export interface Logger {
  info(message: string, meta?: unknown): void;
  warn(message: string, meta?: unknown): void;
  error(message: string, meta?: unknown): void;
  debug(message: string, meta?: unknown): void;
}

function write(level: string, message: string, meta?: unknown) {
  // MCP stdio transport owns stdout, so all logs MUST go to stderr.
  const extra =
    meta === undefined
      ? ""
      : " " + (meta instanceof Error ? meta.message : safeStringify(meta));
  process.stderr.write(`[mcsmanager-mcp] ${level} ${message}${extra}\n`);
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function createLogger(debugEnabled = false): Logger {
  return {
    info: (message, meta) => write("INFO", message, meta),
    warn: (message, meta) => write("WARN", message, meta),
    error: (message, meta) => write("ERROR", message, meta),
    debug: (message, meta) => {
      if (debugEnabled) write("DEBUG", message, meta);
    }
  };
}
