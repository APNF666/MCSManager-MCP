import { z } from "zod";
import { action, anyObject, objectSchema, type ToolDef } from "./types.js";

const instanceQuery = {
  daemonId: z.string().min(1),
  uuid: z.string().min(1).describe("Instance UUID")
};

export const instanceControlTool: ToolDef = {
  name: "instance_control",
  title: "Instance runtime control",
  description:
    "Operate an instance: start, stop, restart, kill, send console command, manage async tasks, " +
    "and reinstall from a preset. Instance ownership is enforced by the Panel. " +
    "Actions: start, stop, restart, kill (destructive), command, stop_async, run_async, install_instance (destructive).",
  actions: {
    start: action("write", "Start an instance.", objectSchema(instanceQuery), (args, ctx) =>
      ctx.client.request({ method: "POST", path: "/protected_instance/open", query: args })
    ),
    stop: action("write", "Stop an instance gracefully.", objectSchema(instanceQuery), (args, ctx) =>
      ctx.client.request({ method: "POST", path: "/protected_instance/stop", query: args })
    ),
    restart: action("write", "Restart an instance.", objectSchema(instanceQuery), (args, ctx) =>
      ctx.client.request({ method: "POST", path: "/protected_instance/restart", query: args })
    ),
    kill: action(
      "destructive",
      "Force-terminate an instance process (may lose unsaved data).",
      objectSchema(instanceQuery),
      (args, ctx) =>
        ctx.client.request({ method: "POST", path: "/protected_instance/kill", query: args })
    ),
    command: action(
      "write",
      "Send a console command to an instance.",
      objectSchema({
        ...instanceQuery,
        command: z.string().min(1).describe("Command text to send to the instance console")
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "POST",
          path: "/protected_instance/command",
          query: args
        })
    ),
    stop_async: action(
      "write",
      "Stop an asynchronous task running on an instance.",
      objectSchema({
        ...instanceQuery,
        parameter: anyObject.optional().describe("Daemon async task stop parameters, e.g. { taskId }")
      }),
      (args, ctx) => {
        const { daemonId, uuid, parameter } = args;
        return ctx.client.request({
          method: "POST",
          path: "/protected_instance/stop_asynchronous",
          query: { daemonId, uuid },
          body: parameter ?? {}
        });
      }
    ),
    run_async: action(
      "write",
      "Start an asynchronous daemon task on an instance (task_name + parameter object).",
      objectSchema({
        ...instanceQuery,
        task_name: z.string().min(1).describe("Daemon task name, e.g. install_instance"),
        parameter: anyObject.optional().describe("Task parameters")
      }),
      (args, ctx) => {
        const { daemonId, uuid, task_name, parameter } = args;
        return ctx.client.request({
          method: "POST",
          path: "/protected_instance/asynchronous",
          query: { daemonId, uuid, task_name },
          body: parameter ?? {}
        });
      }
    ),
    install_instance: action(
      "destructive",
      "Reinstall an instance from a preset package (description + title identify the preset).",
      objectSchema({
        ...instanceQuery,
        description: z.string().min(1),
        title: z.string().min(1)
      }),
      (args, ctx) => {
        const { daemonId, uuid, description, title } = args;
        return ctx.client.request({
          method: "POST",
          path: "/protected_instance/install_instance",
          query: { daemonId, uuid },
          body: { description, title }
        });
      }
    )
  }
};
