import { z } from "zod";
import { action, objectSchema, type ToolDef } from "./types.js";

const fileQuery = {
  daemonId: z.string().min(1),
  uuid: z.string().min(1).describe("Instance UUID")
};

export const fileManagerTool: ToolDef = {
  name: "file_manager",
  title: "Instance file manager",
  description:
    "Manage files inside an instance working directory (paths are relative to the instance root, validated by daemon). " +
    "Actions: status, list, read_text, write_text, mkdir, touch, copy, move, delete (destructive), " +
    "chmod, chmod_batch, compress, download_from_url, stop_download_from_url. " +
    "Binary upload/download endpoints are intentionally not exposed.",
  actions: {
    status: action(
      "read",
      "Get instance file manager status (platform, disks, active tasks).",
      objectSchema(fileQuery),
      (args, ctx) => ctx.client.request({ method: "GET", path: "/files/status", query: args })
    ),
    list: action(
      "read",
      "List files in a directory of the instance.",
      objectSchema({
        ...fileQuery,
        target: z.string().describe("Relative directory path, e.g. '/' or '/plugins'"),
        page: z.number().int().min(0).optional(),
        page_size: z.number().int().min(1).max(100).optional(),
        file_name: z.string().optional().describe("Optional file name filter")
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "GET",
          path: "/files/list",
          query: {
            ...args,
            page: args.page ?? 0,
            page_size: args.page_size ?? 10
          }
        })
    ),
    read_text: action(
      "read",
      "Read a text file inside the instance (uses Panel file/edit read mode).",
      objectSchema({
        ...fileQuery,
        target: z.string().min(1).describe("Relative file path")
      }),
      (args, ctx) => {
        const { daemonId, uuid, target } = args;
        return ctx.client.request({
          method: "PUT",
          path: "/files/",
          query: { daemonId, uuid },
          body: { target },
          timeoutMs: 120000
        });
      }
    ),
    write_text: action(
      "write",
      "Overwrite a text file inside the instance with the provided text.",
      objectSchema({
        ...fileQuery,
        target: z.string().min(1).describe("Relative file path"),
        text: z.string().describe("Full file content")
      }),
      (args, ctx) => {
        const { daemonId, uuid, target, text } = args;
        return ctx.client.request({
          method: "PUT",
          path: "/files/",
          query: { daemonId, uuid },
          body: { target, text },
          timeoutMs: 120000
        });
      }
    ),
    mkdir: action(
      "write",
      "Create a directory inside the instance.",
      objectSchema({ ...fileQuery, target: z.string().min(1) }),
      (args, ctx) => {
        const { daemonId, uuid, target } = args;
        return ctx.client.request({
          method: "POST",
          path: "/files/mkdir",
          query: { daemonId, uuid },
          body: { target }
        });
      }
    ),
    touch: action(
      "write",
      "Create an empty file inside the instance.",
      objectSchema({ ...fileQuery, target: z.string().min(1) }),
      (args, ctx) => {
        const { daemonId, uuid, target } = args;
        return ctx.client.request({
          method: "POST",
          path: "/files/touch",
          query: { daemonId, uuid },
          body: { target }
        });
      }
    ),
    copy: action(
      "write",
      "Copy files/directories. targets is an array of [source, destination] pairs.",
      objectSchema({
        ...fileQuery,
        targets: z.array(z.tuple([z.string().min(1), z.string().min(1)])).min(1)
      }),
      (args, ctx) => {
        const { daemonId, uuid, targets } = args;
        return ctx.client.request({
          method: "POST",
          path: "/files/copy",
          query: { daemonId, uuid },
          body: { targets }
        });
      }
    ),
    move: action(
      "write",
      "Move/rename files or directories. targets is an array of [source, destination] pairs.",
      objectSchema({
        ...fileQuery,
        targets: z.array(z.tuple([z.string().min(1), z.string().min(1)])).min(1)
      }),
      (args, ctx) => {
        const { daemonId, uuid, targets } = args;
        return ctx.client.request({
          method: "PUT",
          path: "/files/move",
          query: { daemonId, uuid },
          body: { targets }
        });
      }
    ),
    delete: action(
      "destructive",
      "Delete files/directories inside the instance.",
      objectSchema({
        ...fileQuery,
        targets: z.array(z.string().min(1)).min(1)
      }),
      (args, ctx) => {
        const { daemonId, uuid, targets } = args;
        return ctx.client.request({
          method: "DELETE",
          path: "/files/",
          query: { daemonId, uuid },
          body: { targets }
        });
      }
    ),
    chmod: action(
      "write",
      "Change file permissions for one target.",
      objectSchema({
        ...fileQuery,
        target: z.string().min(1),
        chmod: z.number().int().min(0),
        deep: z.boolean().optional()
      }),
      (args, ctx) => {
        const { daemonId, uuid, ...rest } = args;
        const body = { ...rest, deep: rest.deep ?? false };
        return ctx.client.request({
          method: "PUT",
          path: "/files/chmod",
          query: { daemonId, uuid },
          body
        });
      }
    ),
    chmod_batch: action(
      "write",
      "Change file permissions for multiple targets.",
      objectSchema({
        ...fileQuery,
        targets: z.array(z.string().min(1)).min(1),
        chmod: z.number().int().min(0),
        deep: z.boolean().optional()
      }),
      (args, ctx) => {
        const { daemonId, uuid, ...rest } = args;
        const body = { ...rest, deep: rest.deep ?? false };
        return ctx.client.request({
          method: "PUT",
          path: "/files/chmod_batch",
          query: { daemonId, uuid },
          body,
          timeoutMs: 300000
        });
      }
    ),
    compress: action(
      "write",
      "Compress (type=1) targets into source archive, or decompress (type=2) source archive into targets directory. code is archive encoding, e.g. 'utf-8'.",
      objectSchema({
        ...fileQuery,
        source: z.string().min(1),
        targets: z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]),
        type: z.number().int().min(1).max(2).describe("1=compress, 2=decompress"),
        code: z.string().min(1).optional()
      }),
      (args, ctx) => {
        const { daemonId, uuid, ...rest } = args;
        const body = { ...rest, code: rest.code ?? "utf-8" };
        return ctx.client.request({
          method: "POST",
          path: "/files/compress",
          query: { daemonId, uuid },
          body,
          timeoutMs: 600000
        });
      }
    ),
    download_from_url: action(
      "write",
      "Ask the daemon to download a URL into the instance directory. Returns a task id (timeUuid).",
      objectSchema({
        ...fileQuery,
        url: z.string().url(),
        file_name: z.string().min(1)
      }),
      (args, ctx) => {
        const { daemonId, uuid, ...body } = args;
        return ctx.client.request({
          method: "POST",
          path: "/files/download_from_url",
          query: { daemonId, uuid },
          body,
          timeoutMs: 120000
        });
      }
    ),
    stop_download_from_url: action(
      "write",
      "Stop a URL download task.",
      objectSchema({
        ...fileQuery,
        taskId: z.string().min(1)
      }),
      (args, ctx) => {
        const { daemonId, uuid, taskId } = args;
        return ctx.client.request({
          method: "POST",
          path: "/files/download_from_url_stop",
          query: { daemonId, uuid },
          body: { taskId }
        });
      }
    )
  }
};
