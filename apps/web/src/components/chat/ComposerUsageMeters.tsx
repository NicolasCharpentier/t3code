import type { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type {
  ServerProviderUsageWindow,
  UsageLimitSourceSnapshots,
} from "@t3tools/contracts/providerUsageLimits";
import type { ServerProvider } from "@t3tools/contracts/server";
import type { ContextWindowSnapshot } from "@t3tools/client-runtime/state/context-window";
import { formatDuration, limitsNotice } from "@t3tools/shared/usageLimitsCopy";
import { paceRemainingPercent } from "@t3tools/shared/usageLimits";
import { Link } from "@tanstack/react-router";
import { useGT, useMessages } from "gt-react";

import { usePrimarySettings } from "../../hooks/useSettings";
import { useNowMinute } from "../../hooks/useNowMinute";
import { useFormattingLocale } from "../../i18n/I18nProvider";
import { formatContextWindowTokens } from "../../lib/contextWindow";
import { cn } from "../../lib/utils";
import { formatUpcomingTimestamp } from "../../timestampFormat";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import { resolveThreadDetailsLimits } from "./ThreadDetailsUsage.logic";
import { composerLimitWindows, contextTone, type ContextTone } from "./ComposerUsageMeters.logic";

const CONTEXT_TONE_CLASS: Record<ContextTone, string> = {
  normal: "text-muted-foreground hover:bg-accent",
  yellow: "bg-meter-yellow text-meter-yellow-ink dark:bg-meter-yellow/20 dark:text-meter-yellow",
  orange: "bg-meter-orange text-meter-orange-ink dark:bg-meter-orange/20 dark:text-meter-orange",
  red: "bg-meter-red text-meter-red-ink dark:bg-meter-red/20 dark:text-meter-red",
};

const CONTROL_CLASS =
  "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2 text-xs whitespace-nowrap tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

/** Context window use and the selected model's session and weekly limits, always in the composer. */
export function ComposerUsageMeters({
  contextWindow,
  providerInstanceId,
  model,
  providers,
  sources,
  compact,
}: {
  readonly contextWindow: ContextWindowSnapshot | null;
  readonly providerInstanceId: ProviderInstanceId | null;
  readonly model: string | null;
  readonly providers: readonly ServerProvider[];
  readonly sources: UsageLimitSourceSnapshots;
  /** Narrow composers drop the bars and keep the figures. */
  readonly compact: boolean;
}) {
  const nowMinute = useNowMinute();
  const now = Date.parse(`${nowMinute}:00Z`);
  const provider = providers.find((entry) => entry.instanceId === providerInstanceId);
  const resolved = resolveThreadDetailsLimits(providerInstanceId, model, providers, sources, now);
  const windows =
    provider && resolved?.kind === "instance" && limitsNotice(resolved.limits) === null
      ? composerLimitWindows(resolved.limits.windows, provider, model)
      : [];
  return (
    <div data-composer-usage-meters className="flex shrink-0 items-center gap-0.5">
      {windows.map((window) => (
        <LimitMeter key={window.id} window={window} now={now} compact={compact} />
      ))}
      <ContextMeter usage={contextWindow} />
    </div>
  );
}

function LimitMeter({
  window,
  now,
  compact,
}: {
  readonly window: ServerProviderUsageWindow;
  readonly now: number;
  readonly compact: boolean;
}) {
  const gt = useGT();
  const m = useMessages();
  const timestampFormat = usePrimarySettings((settings) => settings.timestampFormat);
  const used = Math.round(Math.max(0, Math.min(100, window.usedPercent ?? 0)));
  const timeLeft = paceRemainingPercent(window, now);
  const resetsAt = window.resetsAt ? Date.parse(window.resetsAt) : Number.NaN;
  const short = window.kind === "session" ? "5h" : "7d";
  const label = gt`${{ label: window.label }}: ${{ used }}% used`;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Link
            to="/usage"
            aria-label={label}
            className={cn(CONTROL_CLASS, "text-muted-foreground hover:bg-accent")}
          />
        }
      >
        <span>{short}</span>
        {compact ? null : (
          <span className="relative h-1.5 w-10 rounded-full bg-muted-foreground/20">
            {used > 0 ? (
              <span
                className={cn(
                  "absolute inset-y-0 left-0 rounded-full",
                  window.kind === "session" ? "bg-meter-session" : "bg-meter-weekly",
                )}
                style={{ width: `max(${used}%, 6px)` }}
              />
            ) : null}
            {timeLeft === null ? null : (
              // Time elapsed in the window: fill past the tick means usage runs ahead of it.
              <span
                aria-hidden
                className="absolute -top-0.5 h-2.5 w-px -translate-x-1/2 bg-foreground/50"
                style={{ left: `clamp(0.5px, ${100 - timeLeft}%, calc(100% - 0.5px))` }}
              />
            )}
          </span>
        )}
        <span className="font-medium text-foreground/80">{used}%</span>
      </TooltipTrigger>
      <TooltipPopup side="top">
        <div className="flex flex-col gap-0.5">
          <span className="text-foreground">{label}</span>
          {resetsAt > now && window.resetsAt ? (
            <span className="text-muted-foreground">
              {gt`Resets in ${{ duration: formatDuration(resetsAt - now, m) }} · ${{ time: formatUpcomingTimestamp(window.resetsAt, timestampFormat, now, undefined, m) }}`}
            </span>
          ) : null}
        </div>
      </TooltipPopup>
    </Tooltip>
  );
}

function ContextMeter({ usage }: { readonly usage: ContextWindowSnapshot | null }) {
  const gt = useGT();
  const locale = useFormattingLocale();
  // A conversation with no report yet has used none of its window.
  const usedPercentage = usage === null ? 0 : usage.usedPercentage;
  const maxTokens = usage?.maxTokens != null && usage.maxTokens > 0 ? usage.maxTokens : null;
  const usedTokens = formatContextWindowTokens(usage?.usedTokens ?? 0, locale);
  const used = usedPercentage === null ? null : Math.round(Math.min(100, usedPercentage));
  // The tone follows the rounded figure, so the color never contradicts the number shown.
  const tone = used === null ? "normal" : contextTone(used);
  const label =
    used === null ? gt`Context: ${{ usedTokens }} tokens used` : gt`Context: ${{ used }}% used`;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={label}
            data-composer-context-tone={tone}
            className={cn(CONTROL_CLASS, "cursor-default", CONTEXT_TONE_CLASS[tone])}
          />
        }
      >
        <svg aria-hidden viewBox="0 0 16 16" className="size-3.5 -rotate-90">
          <circle cx="8" cy="8" r="6" fill="none" strokeWidth="2.5" className="stroke-current/25" />
          <circle
            cx="8"
            cy="8"
            r="6"
            fill="none"
            strokeWidth="2.5"
            className="stroke-current"
            pathLength="100"
            strokeDasharray={`${used ?? 0} 100`}
          />
        </svg>
        <span className="font-medium">{used === null ? usedTokens : `${used}%`}</span>
      </TooltipTrigger>
      <TooltipPopup side="top">
        <div className="flex flex-col gap-0.5">
          <span className="text-foreground">{label}</span>
          {usage !== null && maxTokens !== null ? (
            <span className="text-muted-foreground">
              {`${usedTokens} / ${formatContextWindowTokens(maxTokens, locale)}`}
            </span>
          ) : null}
        </div>
      </TooltipPopup>
    </Tooltip>
  );
}
