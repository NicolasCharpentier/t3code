import type { ServerProviderUsageWindow } from "@t3tools/contracts/providerUsageLimits";
import type { ServerProvider } from "@t3tools/contracts/server";
import { describe, expect, it } from "vite-plus/test";

import { composerLimitWindows, contextTone } from "./ComposerUsageMeters.logic";

describe("contextTone", () => {
  it("changes color at 20, 25 and 30 percent", () => {
    expect([0, 19.9, 20, 24.9, 25, 29.9, 30, 100].map(contextTone)).toEqual([
      "normal",
      "normal",
      "yellow",
      "yellow",
      "orange",
      "orange",
      "red",
      "red",
    ]);
  });
});

describe("composerLimitWindows", () => {
  const window = (id: string, kind: ServerProviderUsageWindow["kind"]) =>
    ({ id, kind, label: id, usedPercent: 0 }) as ServerProviderUsageWindow;

  it("keeps the account-wide session and weekly windows", () => {
    const provider = { driver: "claudeAgent", models: [] } as unknown as ServerProvider;
    const windows = [
      window("seven_day", "weekly"),
      window("five_hour", "session"),
      window("seven_day_opus", "weekly"),
    ];
    expect(composerLimitWindows(windows, provider, "claude-opus").map((w) => w.id)).toEqual([
      "five_hour",
      "seven_day",
    ]);
  });

  it("follows the Antigravity pool of the selected model", () => {
    const provider = { driver: "antigravity", models: [] } as unknown as ServerProvider;
    const windows = [
      window("gemini-5h", "session"),
      window("3p-5h", "session"),
      window("gemini-weekly", "weekly"),
      window("3p-weekly", "weekly"),
    ];
    expect(composerLimitWindows(windows, provider, "claude-sonnet").map((w) => w.id)).toEqual([
      "3p-5h",
      "3p-weekly",
    ]);
    expect(composerLimitWindows(windows, provider, "gemini-4-neon").map((w) => w.id)).toEqual([
      "gemini-5h",
      "gemini-weekly",
    ]);
  });
});
