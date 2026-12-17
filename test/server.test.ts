import { afterEach, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { AppConfig } from "../src/config.js";
import type { Logger } from "../src/logger.js";
import { createMcpServer } from "../src/server.js";
import type { ToolContext } from "../src/tools/types.js";

const silentLogger: Logger = {
  info: () => {},
  warn: () => {},
  error: () => {},
  debug: () => {}
};

function makeConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    panelUrl: "http://127.0.0.1:23333",
    apiKey: "key",
    timeoutMs: 30000,
    maxOutputChars: 20000,
    readonly: false,
    allowDestructive: false,
    httpHost: "127.0.0.1",
    httpPort: 3100,
    debug: false,
    ...overrides
  };
}

describe("MCP server registration", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function connectPair(ctx: ToolContext) {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const server = createMcpServer(ctx, silentLogger);
    await server.connect(serverTransport);
    const client = new Client({ name: "test-client", version: "1.0.0" });
    await client.connect(clientTransport);
    return { server, client };
  }

  it("exposes domain-grouped tools and calls Panel via API key", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe("http://127.0.0.1:23333/api/overview/");
      const headers = init?.headers as Record<string, string>;
      expect(headers["x-request-api-key"]).toBe("key");
      return new Response(
        JSON.stringify({ version: "10.22.3", secrets: { apiKey: "leak", safe: 1 } }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    const { client } = await connectPair({
      client: { request: (options: any) => import("../src/panel-client.js").then((m) => new m.PanelClient({ baseUrl: "http://127.0.0.1:23333", apiKey: "key" }).request(options)) } as any,
      config: makeConfig()
    });

    const listed = await client.listTools();
    const names = listed.tools.map((tool) => tool.name);
    expect(names).toHaveLength(15);
    expect(names).toContain("file_manager");
    expect(names).toContain("instance_admin");

    const fileTool = listed.tools.find((tool) => tool.name === "file_manager");
    expect(fileTool?.inputSchema.properties?.action).toBeDefined();
    expect(fileTool?.inputSchema.properties?.daemonId).toBeDefined();

    const result = await client.callTool({ name: "overview", arguments: { action: "get" } });
    const content = (result.content as Array<{ type: string; text: string }>)[0];
    expect(result.isError).toBeFalsy();
    expect(content?.text).toContain('"version": "10.22.3"');
    expect(content?.text).toContain("[REDACTED]");
    expect(content?.text).not.toContain('"leak"');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("accepts conflicting parameter types used by different actions", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(init?.body).toBe(JSON.stringify({ targets: ["a.txt"] }));
      return new Response("true", { status: 200, headers: { "content-type": "application/json" } });
    });
    vi.stubGlobal("fetch", fetchMock);
    const { client } = await connectPair({
      client: {
        request: (options: any) =>
          import("../src/panel-client.js").then((m) =>
            new m.PanelClient({ baseUrl: "http://127.0.0.1:23333", apiKey: "key" }).request(options)
          )
      } as any,
      config: makeConfig({ allowDestructive: true })
    });
    const result = await client.callTool({
      name: "file_manager",
      arguments: { action: "delete", daemonId: "d1", uuid: "i1", targets: ["a.txt"] }
    });
    expect(result.isError).toBeFalsy();
  });

  it("returns tool errors for blocked destructive actions", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { client } = await connectPair({
      client: { request: fetchMock } as any,
      config: makeConfig()
    });
    const result = await client.callTool({
      name: "instance_admin",
      arguments: { action: "delete", daemonId: "d1", uuids: ["i1"], deleteFile: false }
    });
    expect(result.isError).toBe(true);
    const content = (result.content as Array<{ type: string; text: string }>)[0];
    expect(content?.text).toMatch(/destructive/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("respects MCSM_TOOLS allow-list", async () => {
    const { client } = await connectPair({
      client: { request: vi.fn() } as any,
      config: makeConfig({ tools: new Set(["overview"]) })
    });
    const listed = await client.listTools();
    expect(listed.tools.map((tool) => tool.name)).toEqual(["overview"]);
  });
});
