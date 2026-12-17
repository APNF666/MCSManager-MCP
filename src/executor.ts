import { ToolError, type Risk, type ToolContext, type ToolDef } from "./tools/types.js";

const RISK_ORDER: Record<Risk, number> = { read: 0, write: 1, destructive: 2 };

export function maxToolRisk(tool: ToolDef): Risk {
  let max: Risk = "read";
  for (const action of Object.values(tool.actions)) {
    if (RISK_ORDER[action.risk] > RISK_ORDER[max]) max = action.risk;
  }
  return max;
}

export function assertActionAllowed(risk: Risk, ctx: ToolContext, label: string): void {
  if (ctx.config.readonly && risk !== "read") {
    throw new ToolError(
      `${label} is a ${risk} operation but the server is running in read-only mode (MCSM_READONLY=true).`
    );
  }
  if (risk === "destructive" && !ctx.config.allowDestructive) {
    throw new ToolError(
      `${label} is a destructive operation and is disabled by default. ` +
        "Set MCSM_ALLOW_DESTRUCTIVE=true (or --allow-destructive) to enable destructive actions."
    );
  }
}

function formatZodIssues(issues: Array<{ path: PropertyKey[]; message: string }>): string {
  return issues
    .map((issue) => {
      const path = issue.path.map(String).join(".");
      return path ? `${path}: ${issue.message}` : issue.message;
    })
    .join("; ");
}

export async function executeAction(
  tool: ToolDef,
  actionName: string,
  rawArgs: Record<string, unknown>,
  ctx: ToolContext
): Promise<unknown> {
  if (!actionName || typeof actionName !== "string") {
    throw new ToolError(
      `Missing "action" argument for tool ${tool.name}. Available actions: ${Object.keys(tool.actions).join(", ")}`
    );
  }
  const action = tool.actions[actionName];
  if (!action) {
    throw new ToolError(
      `Unknown action "${actionName}" for tool ${tool.name}. Available actions: ${Object.keys(tool.actions).join(", ")}`
    );
  }
  assertActionAllowed(action.risk, ctx, `${tool.name}.${actionName}`);

  const parsed = action.schema.safeParse(rawArgs);
  if (!parsed.success) {
    throw new ToolError(
      `Invalid arguments for ${tool.name}.${actionName}: ${formatZodIssues(parsed.error.issues)}`
    );
  }
  return await action.execute(parsed.data, ctx);
}
