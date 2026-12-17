import { z } from "zod";
import { action, anyObject, objectSchema, type ToolDef } from "./types.js";

export const systemSettingsTool: ToolDef = {
  name: "system_settings",
  title: "Panel system settings and layout",
  description:
    "Read/update Panel system configuration and frontend layout. Admin permission required for writes. " +
    "Actions: get (GET /overview/setting), update (PUT /overview/setting, destructive), " +
    "layout_get, layout_set (POST /overview/layout), layout_reset (DELETE /overview/layout), " +
    "refresh_business_mode. Binary asset upload and install wizard are intentionally not exposed.",
  actions: {
    get: action("read", "Get Panel configuration (secrets redacted).", objectSchema({}), (_args, ctx) =>
      ctx.client.request({ method: "GET", path: "/overview/setting" })
    ),
    update: action(
      "destructive",
      "Update Panel configuration fields (httpPort, enableApiKey, dataPlane, SSO, operation log settings, etc.).",
      objectSchema({
        config: anyObject.describe("Partial SystemConfig fields to update")
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "PUT",
          path: "/overview/setting",
          body: args.config,
          timeoutMs: 60000
        })
    ),
    layout_get: action("read", "Get frontend layout config.", objectSchema({}), (_args, ctx) =>
      ctx.client.request({ method: "GET", path: "/overview/layout" })
    ),
    layout_set: action(
      "write",
      "Set frontend layout config.",
      objectSchema({ config: anyObject.describe("Layout config object") }),
      (args, ctx) =>
        ctx.client.request({ method: "POST", path: "/overview/layout", body: args.config })
    ),
    layout_reset: action(
      "write",
      "Reset frontend layout config to default.",
      objectSchema({}),
      (_args, ctx) => ctx.client.request({ method: "DELETE", path: "/overview/layout" })
    ),
    refresh_business_mode: action(
      "write",
      "Refresh commercial/business mode status.",
      objectSchema({}),
      (_args, ctx) =>
        ctx.client.request({ method: "POST", path: "/overview/refresh_business_mode" })
    )
  }
};
