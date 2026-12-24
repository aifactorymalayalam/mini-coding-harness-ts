import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { HarnessConfig, Provider } from "./types.ts";

/**
 * Tiny zero-dependency `.env` loader so viewers on Node 20/22/24
 * don't need extra runtime packages.
 */
function loadDotEnv(filePath: string): void {
  if (!existsSync(filePath)) return;

  const content = readFileSync(filePath, "utf-8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function parseNumber(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function loadConfig(): HarnessConfig {
  loadDotEnv(resolve(process.cwd(), ".env"));

  const rawProvider = process.env.LLM_PROVIDER?.trim().toLowerCase();
  const rawBaseUrl = process.env.LLM_BASE_URL?.trim();

  const provider: Provider =
    rawProvider === "anthropic" || rawBaseUrl?.includes("api.anthropic.com")
      ? "anthropic"
      : "openai-compatible";

  const defaultBaseUrl =
    provider === "anthropic"
      ? "https://api.anthropic.com/v1"
      : "http://localhost:1234/v1";

  const baseUrl = (rawBaseUrl || defaultBaseUrl).replace(/\/+$/, "");

  const apiKey =
    process.env.LLM_API_KEY?.trim() ||
    (provider === "anthropic" ? "" : "lm-studio");

  const model =
    process.env.LLM_MODEL?.trim() ||
    (provider === "anthropic" ? "claude-sonnet-4-5" : "qwen3-vl-8b");

  return {
    workspaceDir: process.cwd(),
    provider,
    baseUrl,
    apiKey,
    model,
    temperature: parseNumber(process.env.LLM_TEMPERATURE, 0.2),
    maxTokens: parseNumber(process.env.LLM_MAX_TOKENS, 2048),
  };
}
