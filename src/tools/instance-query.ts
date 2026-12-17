import { z } from "zod";
import { action, anyObject, objectSchema, type ToolDef } from "./types.js";

export const instanceQueryTool: ToolDef = {
  name: "instance_query",
  title: "Instance inspection",
  description:
    "Inspect a single instance: details, preset install list, terminal output log, " +
    "process config files, async task status. Instance ownership is enforced by the Panel based on the API key. " +
    "Actions: get, quick_install_list, output_log, process_config_list, process_config_get, async_query.",
  actions: {
    get: action(
      "read",
      "Get instance detail (config, status, etc.).",
      objectSchema({
        daemonId: z.string().min(1),
        uuid: z.string().min(1).describe("Instance UUID")
      }),
      (args, ctx) => ctx.client.request({ method: "GET", path: "/instance", query: args })
    ),
    quick_install_list: action(
      "read",
      "Get the quick-install preset package list.",
      objectSchema({}),
      (_args, ctx) => ctx.client.request({ method: "GET", path: "/instance/quick_install_list" })
    ),
    output_log: action(
      "read",
      "Get the terminal output log of an instance. Optional size like '64kb' or byte count.",
      objectSchema({
        daemonId: z.string().min(1),
        uuid: z.string().min(1),
        size: z.string().optional().describe("Tail size, e.g. '64kb' or a byte number")
      }),
      (args, ctx) =>
        ctx.client.request({ method: "GET", path: "/protected_instance/outputlog", query: args })
    ),
    process_config_list: action(
      "read",
      "List process configuration files detected from a file list.",
      objectSchema({
        daemonId: z.string().min(1),
        uuid: z.string().min(1),
        files: z.array(z.string()).describe("Relative file paths to inspect")
      }),
      (args, ctx) => {
        const { daemonId, uuid, ...body } = args;
        return ctx.client.request({
          method: "POST",
          path: "/protected_instance/process_config/list",
          query: { daemonId, uuid },
          body
        });
      }
    ),
    process_config_get: action(
      "read",
      "Read a process configuration file of an instance.",
      objectSchema({
        daemonId: z.string().min(1),
        uuid: z.string().min(1),
        fileName: z.string().min(1),
        type: z.string().optional()
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "GET",
          path: "/protected_instance/process_config/file",
          query: args
        })
    ),
    async_query: action(
      "read",
      "Query an asynchronous task status on an instance.",
      objectSchema({
        daemonId: z.string().min(1),
        uuid: z.string().min(1),
        task_name: z.string().optional(),
        taskId: z.string().optional().describe("Task id; non-admin users must provide it")
      }),
      (args, ctx) => {
        const { daemonId, uuid, task_name, ...body } = args;
        return ctx.client.request({
          method: "GET",
          path: "/protected_instance/query_asynchronous",
          query: { daemonId, uuid, task_name },
          body
        });
      }
    )
  }
};

export const asyncTaskParamsSchema = anyObject;
