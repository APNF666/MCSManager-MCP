import { z } from "zod";
import type { AppConfig } from "../config.js";
import type { PanelClient } from "../panel-client.js";

export type Risk = "read" | "write" | "destructive";

export interface ToolContext {
  client: PanelClient;
  config: AppConfig;
}

export interface ActionDef {
  description: string;
  risk: Risk;
  schema: z.ZodTypeAny;
  execute: (args: any, ctx: ToolContext) => Promise<unknown>;
}

export interface ToolDef {
  name: string;
  title: string;
  description: string;
  actions: Record<string, ActionDef>;
}

export class ToolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ToolError";
  }
}

export function objectSchema<T extends z.ZodRawShape>(shape: T) {
  return z.object(shape).strict();
}

export function action(
  risk: Risk,
  description: string,
  schema: z.ZodTypeAny,
  execute: (args: any, ctx: ToolContext) => Promise<unknown>
): ActionDef {
  return { risk, description, schema, execute };
}

export const idSchema = z.string().min(1).describe("Resource identifier");
export const optionalId = z.string().min(1).optional();
export const anyObject = z.record(z.string(), z.unknown());
