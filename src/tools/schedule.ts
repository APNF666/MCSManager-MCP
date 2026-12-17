import { z } from "zod";
import { action, objectSchema, type ToolDef } from "./types.js";

export const scheduleTool: ToolDef = {
  name: "schedule",
  title: "Instance scheduled tasks",
  description:
    "List, create and delete scheduled tasks for an instance. Instance ownership is enforced by the Panel. " +
    "Actions: list, create (name/count/time/actions/type), delete (task_name).",
  actions: {
    list: action(
      "read",
      "List scheduled tasks of an instance.",
      objectSchema({
        daemonId: z.string().min(1),
        uuid: z.string().min(1).describe("Instance UUID")
      }),
      (args, ctx) =>
        ctx.client.request({ method: "GET", path: "/protected_schedule", query: args })
    ),
    create: action(
      "write",
      "Create a scheduled task for an instance.",
      objectSchema({
        daemonId: z.string().min(1),
        uuid: z.string().min(1).describe("Instance UUID"),
        name: z.string().min(1).describe("Task name (no illegal filename characters)"),
        count: z.number().int().min(0).describe("Repeat count (0 = unlimited)"),
        time: z.string().min(1).describe("Cron-like schedule string"),
        actions: z.array(z.record(z.string(), z.unknown())).describe("Task action list"),
        type: z.number().int().describe("Task schedule type")
      }),
      (args, ctx) => {
        const { daemonId, uuid, ...body } = args;
        return ctx.client.request({
          method: "POST",
          path: "/protected_schedule",
          query: { daemonId, uuid },
          body
        });
      }
    ),
    delete: action(
      "destructive",
      "Delete a scheduled task.",
      objectSchema({
        daemonId: z.string().min(1),
        uuid: z.string().min(1).describe("Instance UUID"),
        task_name: z.string().min(1)
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "DELETE",
          path: "/protected_schedule",
          query: { daemonId: args.daemonId, uuid: args.uuid, task_name: args.task_name }
        })
    )
  }
};
