import { z } from "zod";
import { action, objectSchema, type ToolDef } from "./types.js";

export const upgradeTool: ToolDef = {
  name: "upgrade",
  title: "Panel and daemon upgrades",
  description:
    "Check for updates and trigger upgrades for the Panel or a daemon node. Admin permission required. " +
    "Actions: panel_info (read), daemon_info (read, query uuid), panel (destructive self-update; Panel restarts), " +
    "daemon (destructive daemon self-update).",
  actions: {
    panel_info: action("read", "Get Panel version and online update info.", objectSchema({}), (_args, ctx) =>
      ctx.client.request({ method: "GET", path: "/upgrade/panel_info", timeoutMs: 60000 })
    ),
    daemon_info: action(
      "read",
      "Get a daemon's version and update info.",
      objectSchema({ uuid: z.string().min(1).describe("Daemon UUID") }),
      (args, ctx) =>
        ctx.client.request({
          method: "GET",
          path: "/upgrade/daemon_info",
          query: args,
          timeoutMs: 60000
        })
    ),
    panel: action(
      "destructive",
      "Trigger Panel self-update. The Panel restarts shortly after responding.",
      objectSchema({}),
      (_args, ctx) =>
        ctx.client.request({ method: "POST", path: "/upgrade/panel", timeoutMs: 120000 })
    ),
    daemon: action(
      "destructive",
      "Trigger daemon self-update for a node.",
      objectSchema({ uuid: z.string().min(1).describe("Daemon UUID") }),
      (args, ctx) =>
        ctx.client.request({
          method: "POST",
          path: "/upgrade/daemon",
          query: args,
          timeoutMs: 200000
        })
    )
  }
};
