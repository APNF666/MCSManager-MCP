import "./polyfill.js";
import http from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { AppConfig } from "./config.js";
import type { Logger } from "./logger.js";
import { PanelClient } from "./panel-client.js";
import { createMcpServer } from "./server.js";
import { SERVER_NAME, VERSION } from "./version.js";

const MAX_BODY_BYTES = 4 * 1024 * 1024;

function sendJson(res: http.ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function rpcError(res: http.ServerResponse, status: number, code: number, message: string) {
  sendJson(res, status, { jsonrpc: "2.0", error: { code, message }, id: null });
}

export function extractApiKey(req: http.IncomingMessage): string {
  const headerKey = req.headers["x-request-api-key"];
  if (typeof headerKey === "string" && headerKey.trim()) return headerKey.trim();
  const authorization = req.headers["authorization"];
  if (typeof authorization === "string") {
    const match = /^Bearer\s+(.+)$/i.exec(authorization.trim());
    if (match?.[1]) return match[1].trim();
  }
  return "";
}

async function readJsonBody(req: http.IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.length;
    if (total > MAX_BODY_BYTES) throw new Error("Request body too large");
    chunks.push(buffer);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw.trim()) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("Invalid JSON body");
  }
}

function applyCors(req: http.IncomingMessage, res: http.ServerResponse, allowedOrigin?: string) {
  if (!allowedOrigin) return;
  const origin = req.headers.origin;
  if (allowedOrigin === "*") {
    res.setHeader("Access-Control-Allow-Origin", "*");
  } else if (origin && origin === allowedOrigin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Authorization, Content-Type, x-request-api-key, mcp-session-id, mcp-protocol-version"
  );
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
}

export function createHttpHandler(
  config: AppConfig,
  logger: Logger
): http.RequestListener {
  const allowedOrigin = process.env.MCSM_HTTP_CORS_ORIGIN?.trim() || undefined;

  return async (req, res) => {
    try {
      applyCors(req, res, allowedOrigin);
      if (req.method === "OPTIONS") {
        res.statusCode = 204;
        res.end();
        return;
      }

      const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
      if (url.pathname === "/healthz" && req.method === "GET") {
        sendJson(res, 200, { ok: true, name: SERVER_NAME, version: VERSION });
        return;
      }

      if (url.pathname !== "/mcp") {
        sendJson(res, 404, { error: "Not found. MCP endpoint is /mcp" });
        return;
      }

      const requestKey = extractApiKey(req);
      const apiKey = requestKey || config.apiKey;
      if (!apiKey) {
        rpcError(
          res,
          401,
          -32001,
          "Missing Panel API key. Send Authorization: Bearer <apiKey> or configure MCSM_API_KEY."
        );
        return;
      }
      if (!/^[A-Za-z0-9]+$/.test(apiKey)) {
        rpcError(res, 401, -32001, "Invalid Panel API key format.");
        return;
      }

      const client = new PanelClient({
        baseUrl: config.panelUrl,
        apiKey,
        timeoutMs: config.timeoutMs
      });
      const server = createMcpServer({ client, config }, logger);
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true
      });
      res.on("close", () => {
        void transport.close().catch(() => {});
      });

      let parsedBody: unknown;
      if (req.method === "POST") {
        try {
          parsedBody = await readJsonBody(req);
        } catch (error) {
          rpcError(res, 400, -32700, error instanceof Error ? error.message : "Invalid body");
          return;
        }
      }

      await server.connect(transport);
      await transport.handleRequest(req, res, parsedBody);
    } catch (error) {
      logger.error("HTTP request failed", error);
      if (!res.headersSent) {
        rpcError(res, 500, -32603, error instanceof Error ? error.message : "Internal server error");
      } else {
        res.end();
      }
    }
  };
}

export function startHttpServer(config: AppConfig, logger: Logger): http.Server {
  const handler = createHttpHandler(config, logger);
  const server = http.createServer((req, res) => {
    void handler(req, res);
  });
  server.listen(config.httpPort, config.httpHost, () => {
    logger.info(`MCP HTTP server listening on http://${config.httpHost}:${config.httpPort}/mcp`);
    if (!config.apiKey) {
      logger.info("No static MCSM_API_KEY configured; each request must carry its own API key.");
    }
  });
  return server;
}
