import { z } from "zod";
import { action, anyObject, objectSchema, type ToolDef } from "./types.js";

export const userManagerTool: ToolDef = {
  name: "user_manager",
  title: "User management",
  description:
    "Query and manage Panel users (permissions 1=user, 10=admin). " +
    "Actions: list, search, me (current user or any user for admin), create, update (admin edit incl. password reset), " +
    "delete, update_self (change own password). " +
    "Sensitive account operations (API key rotation, 2FA/SSO flows) are intentionally not exposed. " +
    "create/update/delete/update_self are destructive and disabled by default.",
  actions: {
    list: action("read", "List all users (without secrets).", objectSchema({}), (_args, ctx) =>
      ctx.client.request({ method: "GET", path: "/auth/overview" })
    ),
    search: action(
      "read",
      "Search users with pagination/filter.",
      objectSchema({
        page: z.number().int().min(1).optional(),
        page_size: z.number().int().min(1).max(50).optional(),
        userName: z.string().optional(),
        role: z.union([z.number(), z.string()]).optional().describe("Permission level filter (1 or 10)")
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "GET",
          path: "/auth/search",
          query: { ...args, page: args.page ?? 1, page_size: args.page_size ?? 10 }
        })
    ),
    me: action(
      "read",
      "Get current user profile (admin may pass uuid/advanced for another user). Secrets are redacted.",
      objectSchema({
        uuid: z.string().optional(),
        advanced: z.boolean().optional()
      }),
      (args, ctx) => ctx.client.request({ method: "GET", path: "/auth", query: args })
    ),
    create: action(
      "destructive",
      "Create a new Panel user.",
      objectSchema({
        username: z.string().min(1),
        password: z.string().min(1),
        permission: z.number().int().optional().describe("1=user, 10=admin (default 1)")
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "POST",
          path: "/auth",
          body: { ...args, permission: args.permission ?? 1 },
          timeoutMs: 60000
        })
    ),
    update: action(
      "destructive",
      "Update a user (admin). config may include userName, permission, instances, passWord, etc.",
      objectSchema({
        uuid: z.string().min(1),
        config: anyObject
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "PUT",
          path: "/auth",
          body: { uuid: args.uuid, config: args.config }
        })
    ),
    delete: action(
      "destructive",
      "Delete one or more users by UUID.",
      objectSchema({
        uuids: z.array(z.string().min(1)).min(1)
      }),
      (args, ctx) =>
        ctx.client.request({ method: "DELETE", path: "/auth", body: args.uuids })
    ),
    update_self: action(
      "destructive",
      "Change own password (isInit optional). This invalidates the login session.",
      objectSchema({
        passWord: z.string().min(1),
        isInit: z.boolean().optional()
      }),
      (args, ctx) =>
        ctx.client.request({ method: "PUT", path: "/auth/update", body: args })
    )
  }
};
