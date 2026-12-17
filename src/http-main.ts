#!/usr/bin/env node
import { loadConfig } from "./config.js";
import { startHttpServer } from "./http.js";
import { createLogger } from "./logger.js";

async function main() {
  const config = loadConfig("http", process.argv.slice(2));
  const logger = createLogger(config.debug);
  startHttpServer(config, logger);
}

main().catch((error) => {
  process.stderr.write(`[mcsmanager-mcp] Failed to start: ${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});
