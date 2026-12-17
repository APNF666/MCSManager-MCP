import { z } from "zod";
import { action, anyObject, objectSchema, type ToolDef } from "./types.js";

export const instanceConfigTool: ToolDef = {
  name: "instance_config",
  title: "Instance configuration",
  description:
    "Read/write instance process config files and update low-privilege instance settings. " +
    "Actions: update_protected (PUT /protected_instance/instance_update), " +
    "process_config_set (PUT /protected_instance/process_config/file).",
  actions: {
    update_protected: action(
      "write",
      "Update low-privilege instance settings (ping/rcon/eventTask/terminalOption/extraServiceConfig/crlf/oe/ie/fileCode/stopCommand/advanced params).",
      objectSchema({
        daemonId: z.string().min(1),
        uuid: z.string().min(1).describe("Instance UUID"),
        config: anyObject.describe("Instance config fields accepted by panel low-privilege update")
      }),
      (args, ctx) => {
        const { daemonId, uuid, config } = args;
        return ctx.client.request({
          method: "PUT",
          path: "/protected_instance/instance_update",
          query: { daemonId, uuid },
          body: config
        });
      }
    ),
    process_config_set: action(
      "write",
      "Write a process configuration file of an instance.",
      objectSchema({
        daemonId: z.string().min(1),
        uuid: z.string().min(1).describe("Instance UUID"),
        fileName: z.string().min(1),
        type: z.string().optional(),
        config: anyObject.describe("Configuration contents to write")
      }),
      (args, ctx) => {
        const { daemonId, uuid, fileName, type, config } = args;
        return ctx.client.request({
          method: "PUT",
          path: "/protected_instance/process_config/file",
          query: { daemonId, uuid, fileName, type },
          body: config
        });
      }
    )
  }
};
