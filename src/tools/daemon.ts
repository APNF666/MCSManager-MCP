import { z } from "zod";
import { action, anyObject, objectSchema, type ToolDef } from "./types.js";

export const daemonTool: ToolDef = {
  name: "daemon",
  title: "Daemon (remote node) management",
  description:
    "List and manage MCSManager daemon nodes (remote services) and query their instances. " +
    "Actions: list, instances, global_instances, system, overview, connect (read/query), " +
    "add (register a daemon), update (edit daemon config), delete (remove daemon). " +
    "Admin permission required; add/update/delete are destructive and disabled by default.",
  actions: {
    list: action("read", "List registered daemon nodes (no instances).", objectSchema({}), (_args, ctx) =>
      ctx.client.request({ method: "GET", path: "/service/remote_services_list" })
    ),
    instances: action(
      "read",
      "List instances hosted on a specific daemon.",
      objectSchema({
        daemonId: z.string().min(1),
        page: z.number().int().min(1).optional(),
        page_size: z.number().int().min(1).max(50).optional(),
        instance_name: z.string().optional(),
        status: z.string().optional(),
        tag: z.array(z.string()).optional().describe("Filter by instance tags")
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "GET",
          path: "/service/remote_service_instances",
          query: {
            ...args,
            page: args.page ?? 1,
            page_size: args.page_size ?? 10,
            tag: args.tag ? JSON.stringify(args.tag) : undefined
          }
        })
    ),
    global_instances: action(
      "read",
      "List instances across all daemons (grouped by daemonId).",
      objectSchema({
        page: z.number().int().min(1).optional(),
        page_size: z.number().int().min(1).max(50).optional(),
        instance_name: z.string().optional(),
        status: z.string().optional()
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "GET",
          path: "/service/remote_services_instances_global",
          query: { ...args, page: args.page ?? 1, page_size: args.page_size ?? 10 }
        })
    ),
    system: action("read", "Get system info from all daemons.", objectSchema({}), (_args, ctx) =>
      ctx.client.request({ method: "GET", path: "/service/remote_services_system" })
    ),
    overview: action(
      "read",
      "Get daemon summaries including instance overviews (may be large).",
      objectSchema({}),
      (_args, ctx) => ctx.client.request({ method: "GET", path: "/service/remote_services" })
    ),
    connect: action(
      "write",
      "Trigger a reconnect attempt to a daemon.",
      objectSchema({ uuid: z.string().min(1).describe("Daemon UUID") }),
      (args, ctx) =>
        ctx.client.request({ method: "GET", path: "/service/link_remote_service", query: args })
    ),
    add: action(
      "destructive",
      "Register a new daemon node. Requires the daemon apiKey.",
      objectSchema({
        apiKey: z.string().min(1),
        port: z.number().int().min(1).max(65535),
        ip: z.string().min(1),
        prefix: z.string().optional(),
        remarks: z.string().min(1).describe("Non-empty daemon remarks")
      }),
      (args, ctx) => ctx.client.request({ method: "POST", path: "/service/remote_service", body: args })
    ),
    update: action(
      "destructive",
      "Update a daemon node configuration.",
      objectSchema({
        uuid: z.string().min(1).describe("Daemon UUID"),
        port: z.number().int().min(1).max(65535).optional(),
        ip: z.string().optional(),
        prefix: z.string().optional(),
        apiKey: z.string().optional(),
        remarks: z.string().optional(),
        remoteMappings: z.array(anyObject).optional(),
        daemonPort: z.number().int().min(1).max(65535).optional().describe("Daemon listening port"),
        setting: anyObject.optional().describe("Daemon settings forwarded as info/setting")
      }),
      (args, ctx) => {
        const { uuid, ...body } = args;
        return ctx.client.request({
          method: "PUT",
          path: "/service/remote_service",
          query: { uuid },
          body
        });
      }
    ),
    delete: action(
      "destructive",
      "Remove a daemon node from the panel.",
      objectSchema({ uuid: z.string().min(1).describe("Daemon UUID") }),
      (args, ctx) =>
        ctx.client.request({ method: "DELETE", path: "/service/remote_service", query: args })
    )
  }
};
