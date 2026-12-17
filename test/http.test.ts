import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { AppConfig } from "../src/config.js";
import { createHttpHandler } from "../src/http.js";
import type { Logger } from "../src/logger.js";

const silentLogger: Logger = {
  info: () => {},
  warn: () => {},
  error: () => {},
  debug: () => {}
};

function makeConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    panelUrl: "http://127.0.0.1:1",
    apiKey: "",
    timeoutMs: 30000,
    maxOutputChars: 20000,
    readonly: false,
    allowDestructive: false,
    httpHost: "127.0.0.1",
    httpPort: 0,
    debug: false,
    ...overrides
  };
}

function listen(server: http.Server): Promise<number> {
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port));
  });
}

function close(server: http.Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}

describe("MCP HTTP transport", () => {
  const servers: http.Server[] = [];
  afterEach(async () => {
    await Promise.all(servers.splice(0).map((server) => close(server)));
  });

  it("serves health checks and requires an API key", async () => {
    const mcpServer = http.createServer(
      createHttpHandler(makeConfig(), silentLogger)
    );
    servers.push(mcpServer);
    const port = await listen(mcpServer);

    const health = await fetch(`http://127.0.0.1:${port}/healthz`);
    expect(health.status).toBe(200);
    expect(await health.json()).toMatchObject({ ok: true });

    const unauthorized = await fetch(`http://127.0.0.1:${port}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" })
    });
    expect(unauthorized.status).toBe(401);

    const badOrigin = await fetch(`http://127.0.0.1:${port}/mcp`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer somekey",
        Origin: "http://evil.example"
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" })
    });
    expect(badOrigin.status).toBe(403);
  });

  it("forwards per-request API key to Panel and speaks Streamable HTTP MCP", async () => {
    const captured: Array<{ url?: string; apiKey?: string | string[] }> = [];
    const panel = http.createServer((req, res) => {
      captured.push({ url: req.url, apiKey: req.headers["x-request-api-key"] });
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ version: "10.22.3" }));
    });
    servers.push(panel);
    const panelPort = await listen(panel);

    const mcpServer = http.createServer(
      createHttpHandler(
        makeConfig({ panelUrl: `http://127.0.0.1:${panelPort}` }),
        silentLogger
      )
    );
    servers.push(mcpServer);
    const mcpPort = await listen(mcpServer);

    const client = new Client({ name: "http-test-client", version: "1.0.0" });
    const transport = new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${mcpPort}/mcp`), {
      requestInit: { headers: { Authorization: "Bearer userkey123" } }
    });
    await client.connect(transport);

    const tools = await client.listTools();
    expect(tools.tools.length).toBeGreaterThan(0);

    const result = await client.callTool({ name: "overview", arguments: { action: "get" } });
    expect(result.isError).toBeFalsy();
    expect(JSON.stringify(result.content)).toContain("10.22.3");
    expect(captured).toEqual([
      { url: "/api/overview/", apiKey: "userkey123" }
    ]);

    await transport.close();
    await client.close();
  });
});
