import { describe, expect, it, vi } from "vitest";
import type { AppConfig } from "../src/config.js";
import { executeAction } from "../src/executor.js";
import { ALL_TOOLS } from "../src/tools/index.js";
import type { ToolContext } from "../src/tools/types.js";
import { formatToolResult } from "../src/utils/format.js";
import { redactSecrets } from "../src/utils/redact.js";

function baseConfig(overrides: Partial<AppConfig> = {}): AppConfig {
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

function makeContext(overrides: Partial<AppConfig> = {}) {
  const request = vi.fn(async () => ({ ok: true }));
  const ctx: ToolContext = {
    client: { request } as any,
    config: baseConfig(overrides)
  };
  return { ctx, request };
}

function getTool(name: string) {
  const tool = ALL_TOOLS.find((item) => item.name === name);
  if (!tool) throw new Error(`missing tool ${name}`);
  return tool;
}

describe("tool executor", () => {
  it("routes grouped actions to the expected Panel endpoints", async () => {
    const { ctx, request } = makeContext();
    await executeAction(getTool("file_manager"), "read_text", {
      daemonId: "d1",
      uuid: "i1",
      target: "server.properties"
    }, ctx);
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "PUT",
        path: "/files/",
        query: { daemonId: "d1", uuid: "i1" },
        body: { target: "server.properties" }
      })
    );

    await executeAction(getTool("instance_control"), "command", {
      daemonId: "d1",
      uuid: "i1",
      command: "say hello"
    }, ctx);
    expect(request).toHaveBeenLastCalledWith(
      expect.objectContaining({
        method: "POST",
        path: "/protected_instance/command",
        query: { daemonId: "d1", uuid: "i1", command: "say hello" }
      })
    );

    await executeAction(getTool("overview"), "operation_logs", { limit: 10 }, ctx);
    expect(request).toHaveBeenLastCalledWith(
      expect.objectContaining({ method: "GET", path: "/overview/operation_logs", query: { limit: 10 } })
    );
  });

  it("maps daemon instance tag arrays to the JSON query format", async () => {
    const { ctx, request } = makeContext();
    await executeAction(getTool("daemon"), "instances", {
      daemonId: "d1",
      tag: ["survival", "modded"]
    }, ctx);
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        query: expect.objectContaining({ daemonId: "d1", tag: '["survival","modded"]' })
      })
    );
  });

  it("rejects unknown actions and invalid parameters", async () => {
    const { ctx } = makeContext();
    await expect(
      executeAction(getTool("overview"), "missing", {}, ctx)
    ).rejects.toThrow(/Unknown action/);

    await expect(
      executeAction(getTool("file_manager"), "write_text", { daemonId: "d1" }, ctx)
    ).rejects.toThrow(/Invalid arguments/);

    await expect(
      executeAction(getTool("file_manager"), "read_text", {
        daemonId: "d1",
        uuid: "i1",
        target: "a",
        unexpected: true
      }, ctx)
    ).rejects.toThrow(/Invalid arguments/);
  });

  it("blocks write actions in read-only mode but allows reads", async () => {
    const { ctx, request } = makeContext({ readonly: true });
    await expect(
      executeAction(getTool("instance_control"), "start", { daemonId: "d1", uuid: "i1" }, ctx)
    ).rejects.toThrow(/read-only/);
    expect(request).not.toHaveBeenCalled();

    await executeAction(getTool("instance_query"), "get", { daemonId: "d1", uuid: "i1" }, ctx);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("blocks destructive actions unless explicitly allowed", async () => {
    const { ctx, request } = makeContext();
    await expect(
      executeAction(getTool("instance_admin"), "delete", {
        daemonId: "d1",
        uuids: ["a"],
        deleteFile: true
      }, ctx)
    ).rejects.toThrow(/destructive/);
    expect(request).not.toHaveBeenCalled();

    const allowed = makeContext({ allowDestructive: true });
    await executeAction(getTool("instance_admin"), "delete", {
      daemonId: "d1",
      uuids: ["a"],
      deleteFile: true
    }, allowed.ctx);
    expect(allowed.request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "DELETE",
        path: "/instance",
        query: { daemonId: "d1" },
        body: { uuids: ["a"], deleteFile: true }
      })
    );
  });

  it("supports every declared action name in tool descriptions", () => {
    const names = ALL_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(
      expect.arrayContaining([
        "overview",
        "daemon",
        "instance_query",
        "instance_control",
        "instance_config",
        "instance_admin",
        "file_manager",
        "schedule",
        "user_manager",
        "system_settings",
        "upgrade",
        "environment",
        "java_manager",
        "mod_manager",
        "exchange"
      ])
    );
    for (const tool of ALL_TOOLS) {
      expect(Object.keys(tool.actions).length).toBeGreaterThan(0);
    }
  });
});

describe("redaction and formatting", () => {
  it("redacts sensitive fields recursively", () => {
    const result = redactSecrets({
      user: {
        userName: "admin",
        passWord: "hash",
        apiKey: "secretkey",
        secret: "totp",
        nested: [{ token: "abc", salt: "xyz", normal: 1 }]
      }
    });
    expect(result).toEqual({
      user: {
        userName: "admin",
        passWord: "[REDACTED]",
        apiKey: "[REDACTED]",
        secret: "[REDACTED]",
        nested: [{ token: "[REDACTED]", salt: "[REDACTED]", normal: 1 }]
      }
    });
  });

  it("truncates oversized output", () => {
    const text = formatToolResult("x".repeat(50), 10);
    expect(text).toContain("xxxxxxxxxx");
    expect(text).toContain("truncated 40 chars");
  });
});
