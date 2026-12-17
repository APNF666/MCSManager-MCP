import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { executeAction, maxToolRisk } from "./executor.js";
import { formatError, formatToolResult } from "./utils/format.js";
import { getEnabledTools } from "./tools/index.js";
import type { ToolContext, ToolDef } from "./tools/types.js";
import { SERVER_NAME, VERSION } from "./version.js";
import type { Logger } from "./logger.js";

type ZodShape = Record<string, z.ZodTypeAny>;

function canonicalizeSchema(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalizeSchema);
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([key]) => key !== "description" && key !== "$schema")
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, item]) => [key, canonicalizeSchema(item)] as const);
    return Object.fromEntries(entries);
  }
  return value;
}

function schemaSignature(field: z.ZodTypeAny): string {
  try {
    return JSON.stringify(canonicalizeSchema(z.toJSONSchema(field as z.ZodType)));
  } catch {
    return "unknown";
  }
}

function buildInputShape(tool: ToolDef): ZodShape {
  const shape: ZodShape = {
    action: z
      .enum(Object.keys(tool.actions) as [string, ...string[]])
      .describe(`Action to perform. One of: ${Object.keys(tool.actions).join(", ")}`)
  };
  const signatures = new Map<string, string>();

  for (const action of Object.values(tool.actions)) {
    const def = action.schema as z.ZodObject<ZodShape>;
    const actionShape = def.shape ?? {};
    for (const [key, field] of Object.entries(actionShape)) {
      if (key === "action") continue;
      let optionalField: z.ZodTypeAny;
      try {
        optionalField = field.isOptional?.() ? field : field.optional();
      } catch {
        optionalField = z.unknown().optional();
      }
      const signature = schemaSignature(optionalField);
      const existing = signatures.get(key);
      if (existing === undefined) {
        shape[key] = optionalField;
        signatures.set(key, signature);
      } else if (existing !== signature) {
        // Same parameter name is used with different types across actions;
        // widen it in the advertised schema. The per-action schema still
        // validates the exact shape inside the executor.
        shape[key] = z.any().optional();
        signatures.set(key, "any");
      }
    }
  }
  return shape;
}

function describeActions(tool: ToolDef): string {
  const lines = Object.entries(tool.actions).map(([name, action]) => {
    const schema = action.schema as z.ZodObject<ZodShape>;
    const keys = Object.keys(schema.shape ?? {});
    const params = keys.length ? ` (${keys.join(", ")})` : "";
    return `- ${name}${params} [${action.risk}]: ${action.description}`;
  });
  return `${tool.description}\n\nActions:\n${lines.join("\n")}`;
}

export function createMcpServer(
  ctx: ToolContext,
  logger: Logger,
  options: { tools?: ToolDef[] } = {}
): McpServer {
  const server = new McpServer({ name: SERVER_NAME, version: VERSION });
  const tools = options.tools ?? getEnabledTools(ctx.config.tools);

  for (const tool of tools) {
    const risk = maxToolRisk(tool);
    const inputSchema = buildInputShape(tool);
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: describeActions(tool),
        inputSchema,
        annotations: {
          title: tool.title,
          readOnlyHint: risk === "read",
          destructiveHint: risk === "destructive",
          openWorldHint: true
        }
      },
      async (rawArgs: Record<string, unknown>) => {
        const { action, ...rest } = rawArgs ?? {};
        const label = `${tool.name}.${String(action)}`;
        logger.debug(`Calling ${label}`);
        try {
          const result = await executeAction(tool, String(action ?? ""), rest, ctx);
          return {
            content: [
              {
                type: "text" as const,
                text: formatToolResult(result, ctx.config.maxOutputChars)
              }
            ]
          };
        } catch (error) {
          logger.warn(`Tool call failed: ${label}`, error);
          return {
            isError: true,
            content: [{ type: "text" as const, text: formatError(error) }]
          };
        }
      }
    );
  }

  return server;
}
