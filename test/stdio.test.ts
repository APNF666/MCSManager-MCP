import http from "node:http";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

function listen(server: http.Server): Promise<number> {
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port));
  });
}

function close(server: http.Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}

describe("MCP stdio transport", () => {
  const servers: http.Server[] = [];
  afterEach(async () => {
    await Promise.all(servers.splice(0).map((server) => close(server)));
  });

  it("starts via env config and proxies a tool call to Panel", async () => {
    const panel = http.createServer((req, res) => {
      expect(req.headers["x-request-api-key"]).toBe("stdiokey");
      expect(req.url).toBe("/api/instance/quick_install_list");
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify([{ title: "Paper" }]));
    });
    servers.push(panel);
    const panelPort = await listen(panel);

    const tsxCli = path.resolve("node_modules/tsx/dist/cli.mjs");
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [tsxCli, path.resolve("src/index.ts")],
      env: {
        ...process.env,
        MCSM_PANEL_URL: `http://127.0.0.1:${panelPort}`,
        MCSM_API_KEY: "stdiokey",
        MCSM_TOOLS: "instance_query"
      },
      stderr: "pipe"
    });
    const client = new Client({ name: "stdio-test-client", version: "1.0.0" });
    await client.connect(transport);

    const listed = await client.listTools();
    expect(listed.tools.map((tool) => tool.name)).toEqual(["instance_query"]);

    const result = await client.callTool({
      name: "instance_query",
      arguments: { action: "quick_install_list" }
    });
    expect(result.isError).toBeFalsy();
    expect(JSON.stringify(result.content)).toContain("Paper");

    await client.close();
    await transport.close();
  }, 20000);
});
