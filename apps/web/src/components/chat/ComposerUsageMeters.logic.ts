import type { ServerProviderUsageWindow } from "@t3tools/contracts/providerUsageLimits";
import type { ServerProvider } from "@t3tools/contracts/server";

export type ContextTone = "normal" | "yellow" | "orange" | "red";

/** Fork thresholds: yellow from 20% of the context window, orange from 25%, red from 30%. */
export function contextTone(usedPercentage: number): ContextTone {
  if (usedPercentage >= 30) return "red";
  if (usedPercentage >= 25) return "orange";
  if (usedPercentage >= 20) return "yellow";
  return "normal";
}

/** Whether a limit window meters the selected model. */
function metersModel(
  window: ServerProviderUsageWindow,
  provider: Pick<ServerProvider, "driver" | "models">,
  model: string | null,
): boolean {
  if (model === null) return true;
  if (window.modelIds !== undefined && !window.modelIds.includes(model)) return false;
  if (window.providerIds !== undefined && !window.providerIds.includes(model.split("/")[0] ?? "")) {
    return false;
  }
  if (provider.driver !== "antigravity") return true;
  // Antigravity meters Gemini and Claude/GPT ("3p-") models in separate buckets.
  const slug = provider.models.find((entry) => entry.aliases?.includes(model))?.slug ?? model;
  const family = slug.match(/^(gemini|claude|gpt)-/)?.[1];
  const pool = window.id.match(/^(gemini|3p)-/)?.[1];
  return (
    pool === undefined || family === undefined || (pool === "gemini") === (family === "gemini")
  );
}

/** The session and weekly windows of the selected model, in that order. */
export function composerLimitWindows(
  windows: readonly ServerProviderUsageWindow[],
  provider: Pick<ServerProvider, "driver" | "models">,
  model: string | null,
): ServerProviderUsageWindow[] {
  const metered = windows.filter((window) => metersModel(window, provider, model));
  return (["session", "weekly"] as const).flatMap((kind) => {
    // Providers list the account-wide window before any model-specific one.
    const window = metered.find((entry) => entry.kind === kind);
    return window ? [window] : [];
  });
}
