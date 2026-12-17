import { z } from "zod";
import { action, anyObject, objectSchema, type ToolDef } from "./types.js";

export const exchangeTool: ToolDef = {
  name: "exchange",
  title: "Commercial/business exchange API",
  description:
    "Integrate with the commercial/business exchange endpoints (node status, instance query, buy/renew). " +
    "Actions: ping (read), query_instance (read), buy (destructive), renew (destructive), " +
    "request_buy_instance (destructive, redeem-code based). SSO token generation is not exposed.",
  actions: {
    ping: action(
      "read",
      "Query exchange node status (PING).",
      objectSchema({ data: anyObject.optional() }),
      (args, ctx) =>
        ctx.client.request({
          method: "POST",
          path: "/exchange/",
          body: { request_action: "ping", data: args.data ?? {} }
        })
    ),
    query_instance: action(
      "read",
      "Query exchanged instances by user id.",
      objectSchema({ data: anyObject.describe("Query parameters such as username") }),
      (args, ctx) =>
        ctx.client.request({
          method: "POST",
          path: "/exchange/",
          body: { request_action: "query_instance", data: args.data }
        })
    ),
    buy: action(
      "destructive",
      "Buy a new instance through the exchange API.",
      objectSchema({ data: anyObject.describe("Buy parameters") }),
      (args, ctx) =>
        ctx.client.request({
          method: "POST",
          path: "/exchange/",
          body: { request_action: "buy", data: args.data },
          timeoutMs: 60000
        })
    ),
    renew: action(
      "destructive",
      "Renew an exchanged instance.",
      objectSchema({ data: anyObject.describe("Renew parameters") }),
      (args, ctx) =>
        ctx.client.request({
          method: "POST",
          path: "/exchange/",
          body: { request_action: "renew", data: args.data },
          timeoutMs: 60000
        })
    ),
    request_buy_instance: action(
      "destructive",
      "Buy/renew an instance using a redeem code (public exchange endpoint).",
      objectSchema({
        productId: z.number().int(),
        daemonId: z.string().min(1),
        code: z.string().min(1),
        instanceId: z.string().optional(),
        username: z.string().optional()
      }),
      (args, ctx) =>
        ctx.client.request({
          method: "POST",
          path: "/exchange/request_buy_instance",
          body: args,
          timeoutMs: 60000
        })
    )
  }
};
