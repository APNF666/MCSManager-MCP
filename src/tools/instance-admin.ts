import { z } from "zod";
import { action, anyObject, objectSchema, type ToolDef } from "./types.js";

const instanceRefs = z
  .array(
    z
      .object({
        daemonId: z.string().min(1),
        instanceUuid: z.string().min(1)
      })
      .strict()
  )
  .min(1);

export const instanceAdminTool: ToolDef = {
  name: "instance_admin",
  title: "Instance administration",
  description:
    "Create, update, delete and batch-operate instances (admin permission). " +
    "Actions: create (query daemonId + config object), update (query daemonId/uuid + config), " +
    "delete (uuids + deleteFile), multi_start, multi_stop, multi_restart, multi_kill. " +
    "All actions are destructive and disabled by default unless MCSM_ALLOW_DESTRUCTIVE=true.",
  actions: {
    create: action(
      "destructive",
      "Create a new instance on a daemon.",
      objectSchema({
        daemonId: z.string().min(1),
        config: anyObject.describe("Instance configuration (nickname, process config, etc.)")
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "POST",
          path: "/instance",
          query: { daemonId: args.daemonId },
          body: args.config
        })
    ),
    update: action(
      "destructive",
      "Update an instance's full configuration (admin).",
      objectSchema({
        daemonId: z.string().min(1),
        uuid: z.string().min(1).describe("Instance UUID"),
        config: anyObject.describe("Full instance configuration changes")
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "PUT",
          path: "/instance",
          query: { daemonId: args.daemonId, uuid: args.uuid },
          body: args.config
        })
    ),
    delete: action(
      "destructive",
      "Delete one or more instances.",
      objectSchema({
        daemonId: z.string().min(1),
        uuids: z.array(z.string().min(1)).min(1).describe("Instance UUIDs to delete"),
        deleteFile: z.boolean().describe("Also delete instance working directory files")
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "DELETE",
          path: "/instance",
          query: { daemonId: args.daemonId },
          body: { uuids: args.uuids, deleteFile: args.deleteFile }
        })
    ),
    multi_start: action(
      "destructive",
      "Batch start instances across daemons.",
      objectSchema({ instances: instanceRefs }),
      (args, ctx) =>
        ctx.client.request({ method: "POST", path: "/instance/multi_open", body: args.instances })
    ),
    multi_stop: action(
      "destructive",
      "Batch stop instances across daemons.",
      objectSchema({ instances: instanceRefs }),
      (args, ctx) =>
        ctx.client.request({ method: "POST", path: "/instance/multi_stop", body: args.instances })
    ),
    multi_restart: action(
      "destructive",
      "Batch restart instances across daemons.",
      objectSchema({ instances: instanceRefs }),
      (args, ctx) =>
        ctx.client.request({
          method: "POST",
          path: "/instance/multi_restart",
          body: args.instances
        })
    ),
    multi_kill: action(
      "destructive",
      "Batch kill instances across daemons.",
      objectSchema({ instances: instanceRefs }),
      (args, ctx) =>
        ctx.client.request({ method: "POST", path: "/instance/multi_kill", body: args.instances })
    )
  }
};
