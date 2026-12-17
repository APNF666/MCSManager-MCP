import { z } from "zod";
import { action, objectSchema, type ToolDef } from "./types.js";

export const javaManagerTool: ToolDef = {
  name: "java_manager",
  title: "Java runtime manager",
  description:
    "List, add, download, select and delete Java runtimes on a daemon for an instance. " +
    "Actions: list, add (admin), download (admin), using, delete (admin, destructive).",
  actions: {
    list: action(
      "read",
      "List Java runtimes available on a daemon.",
      objectSchema({
        daemonId: z.string().min(1),
        instanceId: z.string().min(1).describe("Instance UUID")
      }),
      (args, ctx) =>
        ctx.client.request({ method: "GET", path: "/java_manager/list", query: args })
    ),
    add: action(
      "write",
      "Register an existing Java runtime path on a daemon (admin).",
      objectSchema({
        daemonId: z.string().min(1),
        instanceId: z.string().optional().describe("Optional instance context for ownership middleware"),
        name: z.string().min(1),
        path: z.string().min(1).describe("Java executable path on the daemon host")
      }),
      (args, ctx) => {
        const { daemonId, instanceId, ...body } = args;
        return ctx.client.request({
          method: "POST",
          path: "/java_manager/add",
          query: { daemonId, instanceId },
          body
        });
      }
    ),
    download: action(
      "write",
      "Download a Java runtime version to a daemon (admin).",
      objectSchema({
        daemonId: z.string().min(1),
        instanceId: z.string().min(1).describe("Instance UUID"),
        name: z.string().min(1),
        version: z.string().min(1)
      }),
      (args, ctx) => {
        const { daemonId, instanceId, ...body } = args;
        return ctx.client.request({
          method: "POST",
          path: "/java_manager/download",
          query: { daemonId, instanceId },
          body,
          timeoutMs: 120000
        });
      }
    ),
    using: action(
      "write",
      "Select the Java runtime used by an instance.",
      objectSchema({
        daemonId: z.string().min(1),
        instanceId: z.string().min(1).describe("Instance UUID"),
        id: z.string().min(1).describe("Java runtime id")
      }),
      (args, ctx) => {
        const { daemonId, instanceId, ...body } = args;
        return ctx.client.request({
          method: "POST",
          path: "/java_manager/using",
          query: { daemonId, instanceId },
          body
        });
      }
    ),
    delete: action(
      "destructive",
      "Delete a Java runtime from a daemon (admin).",
      objectSchema({
        daemonId: z.string().min(1),
        instanceId: z.string().optional().describe("Optional instance context for ownership middleware"),
        id: z.string().min(1).describe("Java runtime id")
      }),
      (args, ctx) => {
        const { daemonId, instanceId, ...body } = args;
        return ctx.client.request({
          method: "DELETE",
          path: "/java_manager/delete",
          query: { daemonId, instanceId },
          body
        });
      }
    )
  }
};
