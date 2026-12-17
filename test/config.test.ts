import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { loadConfig, parseCliOptions } from "../src/config.js";

const ENV_KEYS = [
  "MCSM_PANEL_URL",
  "MCSM_API_KEY",
  "MCSM_TIMEOUT_MS",
  "MCSM_MAX_OUTPUT_CHARS",
  "MCSM_READONLY",
  "MCSM_ALLOW_DESTRUCTIVE",
  "MCSM_TOOLS",
  "MCSM_HTTP_HOST",
  "MCSM_HTTP_PORT",
  "MCSM_DEBUG"
];

describe("config", () => {
  const saved: Record<string, string | undefined> = {};
  beforeEach(() => {
    for (const key of ENV_KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
  });
  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  it("parses CLI options", () => {
    const options = parseCliOptions([
      "--panel-url",
      "http://127.0.0.1:23333/",
      "--api-key",
      "abc123",
      "--readonly",
      "--allow-destructive",
      "--timeout-ms",
      "5000",
      "--tools",
      "overview,file_manager",
      "--debug"
    ]);
    expect(options).toMatchObject({
      panelUrl: "http://127.0.0.1:23333/",
      apiKey: "abc123",
      readonly: true,
      allowDestructive: true,
      timeoutMs: 5000,
      tools: "overview,file_manager",
      debug: true
    });
  });

  it("requires panel url and stdio api key", () => {
    expect(() => loadConfig("stdio", [])).toThrow(/MCSM_PANEL_URL/);
    expect(() => loadConfig("stdio", ["--panel-url", "http://127.0.0.1:23333"])).toThrow(
      /MCSM_API_KEY/
    );
  });

  it("allows HTTP mode without static API key", () => {
    const config = loadConfig("http", ["--panel-url", "http://127.0.0.1:23333/"]);
    expect(config.panelUrl).toBe("http://127.0.0.1:23333");
    expect(config.apiKey).toBe("");
    expect(config.httpHost).toBe("127.0.0.1");
    expect(config.httpPort).toBe(3100);
    expect(config.readonly).toBe(false);
    expect(config.allowDestructive).toBe(false);
  });

  it("reads environment variables and parses tool allow-list", () => {
    process.env.MCSM_PANEL_URL = "https://panel.example.com/prefix/";
    process.env.MCSM_API_KEY = "key123";
    process.env.MCSM_READONLY = "true";
    process.env.MCSM_ALLOW_DESTRUCTIVE = "1";
    process.env.MCSM_TOOLS = " overview , daemon ";
    process.env.MCSM_TIMEOUT_MS = "45000";
    process.env.MCSM_HTTP_PORT = "8088";

    const config = loadConfig("http", []);
    expect(config.panelUrl).toBe("https://panel.example.com/prefix");
    expect(config.readonly).toBe(true);
    expect(config.allowDestructive).toBe(true);
    expect(config.timeoutMs).toBe(45000);
    expect(config.httpPort).toBe(8088);
    expect([...(config.tools ?? [])]).toEqual(["overview", "daemon"]);
  });

  it("rejects invalid boolean and url values", () => {
    process.env.MCSM_PANEL_URL = "ftp://example.com";
    expect(() => loadConfig("http", [])).toThrow(/http or https/);
    process.env.MCSM_PANEL_URL = "http://127.0.0.1:23333";
    process.env.MCSM_READONLY = "maybe";
    expect(() => loadConfig("http", [])).toThrow(/Invalid boolean/);
  });
});
