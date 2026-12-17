import { z } from "zod";
import { action, objectSchema, type ToolDef } from "./types.js";

export const overviewTool: ToolDef = {
  name: "overview",
  title: "Panel overview and audit logs",
  description:
    "Inspect the MCSManager Panel overview (system stats, daemons, charts) and operation/audit logs. " +
    "Actions: get (GET /overview/); operation_logs (latest N entries, limit 1-200); " +
    "search_operation_logs (paginated/filtered audit search). Admin permission required.",
  actions: {
    get: action(
      "read",
      "Get panel overview and remote daemon summaries.",
      objectSchema({}),
      (_args, ctx) => ctx.client.request({ method: "GET", path: "/overview/", timeoutMs: 60000 })
    ),
    operation_logs: action(
      "read",
      "Get the latest operation logs.",
      objectSchema({
        limit: z.number().int().min(1).max(200).optional().describe("Number of entries (1-200, default 20)")
      }),
      (args, ctx) => ctx.client.request({ method: "GET", path: "/overview/operation_logs", query: args })
    ),
    search_operation_logs: action(
      "read",
      "Search operation logs with pagination and filters.",
      objectSchema({
        page: z.number().int().min(1).optional(),
        page_size: z.number().int().min(1).max(100).optional(),
        type: z.string().optional().describe("Operation log type"),
        level: z.string().optional().describe("Log level"),
        operator_name: z.string().optional(),
        start_time: z.number().optional().describe("Start timestamp (milliseconds)"),
        end_time: z.number().optional().describe("End timestamp (milliseconds)"),
        keyword: z.string().optional()
      }),
      (args, ctx) =>
        ctx.client.request({ method: "GET", path: "/overview/operation_logs/search", query: args })
    )
  }
};
