import { daemonTool } from "./daemon.js";
import { environmentTool } from "./environment.js";
import { exchangeTool } from "./exchange.js";
import { fileManagerTool } from "./file-manager.js";
import { instanceAdminTool } from "./instance-admin.js";
import { instanceConfigTool } from "./instance-config.js";
import { instanceControlTool } from "./instance-control.js";
import { instanceQueryTool } from "./instance-query.js";
import { javaManagerTool } from "./java-manager.js";
import { modManagerTool } from "./mod-manager.js";
import { overviewTool } from "./overview.js";
import { scheduleTool } from "./schedule.js";
import { systemSettingsTool } from "./system-settings.js";
import { upgradeTool } from "./upgrade.js";
import { userManagerTool } from "./user-manager.js";
import type { ToolDef } from "./types.js";

export const ALL_TOOLS: ToolDef[] = [
  overviewTool,
  daemonTool,
  instanceQueryTool,
  instanceControlTool,
  instanceConfigTool,
  instanceAdminTool,
  fileManagerTool,
  scheduleTool,
  userManagerTool,
  systemSettingsTool,
  upgradeTool,
  environmentTool,
  javaManagerTool,
  modManagerTool,
  exchangeTool
];

export function getEnabledTools(allowed?: Set<string>): ToolDef[] {
  if (!allowed || allowed.size === 0) return ALL_TOOLS;
  return ALL_TOOLS.filter((tool) => allowed.has(tool.name));
}
