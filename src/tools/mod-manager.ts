import { z } from "zod";
import { action, anyObject, objectSchema, type ToolDef } from "./types.js";

export const modManagerTool: ToolDef = {
  name: "mod_manager",
  title: "Mod manager",
  description:
    "Search Minecraft versions/mods and manage installed mods inside an instance. " +
    "Actions: mc_versions, info, search, versions, list, config_files, batch_info (read); " +
    "download, stop_transfer, toggle (write); delete (destructive).",
  actions: {
    mc_versions: action(
      "read",
      "Get available Minecraft versions.",
      objectSchema({}),
      (_args, ctx) => ctx.client.request({ method: "GET", path: "/mod/mc_versions", timeoutMs: 60000 })
    ),
    info: action(
      "read",
      "Get mod project info by file hash.",
      objectSchema({ hash: z.string().min(1) }),
      (args, ctx) => ctx.client.request({ method: "GET", path: "/mod/info", query: args })
    ),
    search: action(
      "read",
      "Search mod projects on Modrinth/CurseForge (source all/Modrinth/CurseForge).",
      objectSchema({
        query: z.string().optional(),
        offset: z.number().int().min(0).max(100000).optional(),
        limit: z.number().int().min(1).max(50).optional(),
        source: z.string().optional(),
        version: z.string().optional(),
        type: z.string().optional(),
        loader: z.string().optional(),
        environment: z.string().optional()
      }),
      (args, ctx) =>
        ctx.client.request({ method: "GET", path: "/mod/search", query: args, timeoutMs: 60000 })
    ),
    versions: action(
      "read",
      "Get versions for a mod project.",
      objectSchema({
        projectId: z.string().min(1),
        source: z.string().optional().describe("Modrinth or CurseForge")
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "GET",
          path: "/mod/versions",
          query: { ...args, source: args.source ?? "Modrinth" },
          timeoutMs: 60000
        })
    ),
    list: action(
      "read",
      "List installed mods of an instance.",
      objectSchema({
        daemonId: z.string().min(1),
        uuid: z.string().min(1).describe("Instance UUID"),
        page: z.number().int().min(1).optional(),
        pageSize: z.number().int().min(1).max(50).optional(),
        folder: z.string().optional(),
        search: z.string().optional()
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "GET",
          path: "/mod/list",
          query: {
            daemonId: args.daemonId,
            uuid: args.uuid,
            page: args.page,
            pageSize: args.pageSize,
            folder: args.folder,
            search: args.search
          }
        })
    ),
    config_files: action(
      "read",
      "List config files associated with an installed mod.",
      objectSchema({
        daemonId: z.string().min(1),
        uuid: z.string().min(1).describe("Instance UUID"),
        modId: z.string().min(1),
        type: z.string().min(1),
        fileName: z.string().min(1)
      }),
      (args, ctx) => ctx.client.request({ method: "GET", path: "/mod/config_files", query: args })
    ),
    batch_info: action(
      "read",
      "Get mod project info for a list of hashes.",
      objectSchema({ hashes: z.array(z.string().min(1)).min(1) }),
      (args, ctx) =>
        ctx.client.request({ method: "POST", path: "/mod/batch_info", body: args, timeoutMs: 60000 })
    ),
    download: action(
      "write",
      "Install a mod by URL into an instance (Panel validates URL safety).",
      objectSchema({
        daemonId: z.string().min(1),
        uuid: z.string().min(1).describe("Instance UUID"),
        url: z.string().url(),
        fileName: z.string().min(1),
        projectType: z.string().min(1).describe("Mod project type, e.g. mod/plugin/datapack"),
        fallbackUrl: z.string().url().optional(),
        extraInfo: anyObject.optional(),
        oldFileName: z.string().optional()
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "POST",
          path: "/mod/download",
          body: args,
          timeoutMs: 120000
        })
    ),
    stop_transfer: action(
      "write",
      "Stop an in-progress mod download/upload.",
      objectSchema({
        daemonId: z.string().min(1),
        uuid: z.string().min(1).describe("Instance UUID"),
        fileName: z.string().min(1),
        type: z.string().min(1).describe("download or upload"),
        uploadId: z.string().optional()
      }),
      (args, ctx) => ctx.client.request({ method: "POST", path: "/mod/stop_transfer", body: args })
    ),
    toggle: action(
      "write",
      "Enable/disable an installed mod (move between mods and disabled folder).",
      objectSchema({
        daemonId: z.string().min(1),
        uuid: z.string().min(1).describe("Instance UUID"),
        fileName: z.string().min(1)
      }),
      (args, ctx) => ctx.client.request({ method: "POST", path: "/mod/toggle", body: args })
    ),
    delete: action(
      "destructive",
      "Delete an installed mod file.",
      objectSchema({
        daemonId: z.string().min(1),
        uuid: z.string().min(1).describe("Instance UUID"),
        fileName: z.string().min(1)
      }),
      (args, ctx) => ctx.client.request({ method: "POST", path: "/mod/delete", body: args })
    )
  }
};
