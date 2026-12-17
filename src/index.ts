#!/usr/bin/env node
import "./polyfill.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfig } from "./config.js";
import { createLogger } from "./logger.js";
import { PanelClient } from "./panel-client.js";
import { createMcpServer } from "./server.js";
import { SERVER_NAME, VERSION } from "./version.js";

async function main() {
  const config = loadConfig("stdio", process.argv.slice(2));
  const logger = createLogger(config.debug);
  const client = new PanelClient({
    baseUrl: config.panelUrl,
    apiKey: config.apiKey,
    timeoutMs: config.timeoutMs
  });
  const server = createMcpServer({ client, config }, logger);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  logger.info(
    `${SERVER_NAME} ${VERSION} stdio ready (panel=${config.panelUrl}, readonly=${config.readonly}, allowDestructive=${config.allowDestructive})`
  );
}

main().catch((error) => {
  process.stderr.write(`[mcsmanager-mcp] Failed to start: ${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});
