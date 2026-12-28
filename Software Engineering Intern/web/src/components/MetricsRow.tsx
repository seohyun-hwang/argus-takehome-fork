"use client";

import { useState } from "react";
import { CARD_HELP } from "@/lib/cardHelpCopy";
import { getCardTone, type CardTone } from "@/lib/cardTheme";
import { formatCompactDollars, formatPercentage } from "@/lib/formatting";
import type { ExploreResponse, HouseholdPlan } from "@/lib/types";
import { VISUAL_THEMES, resolveVisualTheme, type VisualThemeId } from "@/lib/visualThemes";
import { CardAccentBorder } from "./CardAccentBorder";
import { CardHoverInfo } from "./CardInfoPopover";

interface MetricsRowProps {
    plan: HouseholdPlan;
    explorationData: ExploreResponse | null;
    isDarkMode: boolean;
    visualTheme?: VisualThemeId;
}

interface MetricCardItem {
    key: string;
    label: string;
    value: string;
    sublabel: string;
    tone: CardTone;
    helpKey: keyof typeof CARD_HELP;
}

export function MetricsRow({
                               plan,
                               explorationData,
                               isDarkMode,
                               visualTheme,
                           }: MetricsRowProps) {
    const [isMobileExpanded, setIsMobileExpanded] = useState(false);

    const base = explorationData?.base_metrics ?? null;
    const top = explorationData?.results[0] ?? null;
    const themeDef = VISUAL_THEMES[resolveVisualTheme(visualTheme)];

    const cards: MetricCardItem[] = [
        {
            key: "survival",
            label: "Survival Rate",
            value: base ? formatPercentage(base.success_rate) : "—",
            sublabel: `Target ${formatPercentage(plan.success_threshold, 0)}`,
            tone: "survival",
            helpKey: "survivalRate",
        },
        {
            key: "median",
            label: "Median Ending (P50)",
            value: base ? formatCompactDollars(base.median_ending_balance) : "—",
            sublabel: `After ${plan.horizon_years} years`,
            tone: "median",
            helpKey: "medianBalance",
        },
        {
            key: "downside",
            label: "Downside (P10)",
            value: base ? formatCompactDollars(base.p10_ending_balance) : "—",
            sublabel: "10th percentile market",
            tone: "downside",
            helpKey: "p10Balance",
        },
        {
            key: "shortfall",
            label: "Mean Shortfall",
            value: base ? formatCompactDollars(base.mean_shortfall) : "—",
            sublabel: "Avg unfunded spending",
            tone: "shortfall",
            helpKey: "meanShortfall",
        },
        {
            key: "top-pick",
            label: "Top Adjustment",
            value: top ? top.option.label : "—",
            sublabel: top
                ? `${formatPercentage(top.metrics.success_rate)} survival`
                : "Evaluating options...",
            tone: "recommendation",
            helpKey: "topRecommendation",
        },
    ];

    return (
        <div
            className={`relative overflow-visible rounded-2xl border shadow-inner transition-all ${
                isMobileExpanded ? "p-3" : "p-2"
            } lg:px-3 lg:pb-3 lg:pt-4 ${
                isDarkMode ? themeDef.rackTrayDark : themeDef.rackTrayLight
            }`}
        >
            {/* Mobile-only dropdown toggle header */}
            <button
                type="button"
                onClick={() => setIsMobileExpanded((prev) => !prev)}
                aria-expanded={isMobileExpanded}
                aria-controls="metrics-cards-panel"
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition lg:hidden ${
                    isDarkMode
                        ? "bg-slate-900/50 text-slate-100 hover:bg-slate-900/75"
                        : "bg-white/75 text-slate-900 hover:bg-white"
                }`}
            >
                <div className="flex min-w-0 items-center gap-2.5">
                    <span className="shrink-0 text-xs font-semibold uppercase tracking-wider opacity-80">
                        Key Metrics
                    </span>
                    <span
                        className={`truncate rounded-full border px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                            isDarkMode
                                ? "border-slate-700 bg-slate-800/80 text-slate-200"
                                : "border-slate-200 bg-slate-100 text-slate-700"
                        }`}
                    >
                        {base ? `${formatPercentage(base.success_rate)} survival` : "Loading..."}
                    </span>
                </div>
                <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className={`h-5 w-5 shrink-0 transition-transform duration-200 ${
                        isMobileExpanded ? "rotate-180" : ""
                    } ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}
                >
                    <path
                        fillRule="evenodd"
                        d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
                        clipRule="evenodd"
                    />
                </svg>
            </button>

            {/* Cards container: collapsible on mobile, always expanded on desktop */}
            <div
                id="metrics-cards-panel"
                className={`${
                    isMobileExpanded ? "relative mt-3 pl-3.5" : "hidden"
                } lg:static lg:mt-0 lg:block lg:pl-0`}
            >
                {/* Mobile: recessed vertical left-slot shadow */}
                <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-2 left-1 w-4 rounded-full blur-sm lg:hidden ${
                        isDarkMode ? "bg-black/60" : "bg-slate-900/12"
                    }`}
                />

                <div className="relative z-10 grid grid-cols-1 gap-2.5 lg:grid-cols-5">
                    {cards.map((item) => {
                        const tone = getCardTone(item.tone, isDarkMode, visualTheme);
                        const bodyPrefix =
                            item.key === "top-pick" && top ? (
                                <>
                                    Current suggestion:{" "}
                                    <strong className={`font-bold ${isDarkMode ? "text-white" : "text-slate-900"}`}>
                                        {top.option.label}
                                    </strong>{" "}
                                    ({formatPercentage(top.metrics.success_rate)} survival).
                                </>
                            ) : undefined;

                        return (
                            <CardHoverInfo
                                key={item.key}
                                help={CARD_HELP[item.helpKey]}
                                bodyPrefix={bodyPrefix}
                                isDarkMode={isDarkMode}
                                className="h-full"
                            >
                                <article
                                    className={`relative flex h-full -translate-x-1 flex-col rounded-l-lg rounded-r-xl border pl-4 shadow-[0_2px_6px_rgba(15,23,42,0.10),0_1px_0_rgba(255,255,255,0.6)_inset] transition-all duration-200 ease-out active:translate-x-3.5 group-hover:translate-x-3.5 group-hover:scale-[1.01] group-hover:shadow-[12px_6px_22px_-8px_rgba(15,23,42,0.28)] group-focus-within:translate-x-3.5 group-focus-within:scale-[1.01] lg:translate-x-0 lg:translate-y-1 lg:rounded-b-lg lg:rounded-t-xl lg:pb-5 lg:pl-0 lg:active:translate-x-0 lg:active:-translate-y-3.5 lg:group-hover:translate-x-0 lg:group-hover:-translate-y-3.5 lg:group-hover:scale-[1.015] lg:group-hover:shadow-[0_14px_24px_-8px_rgba(15,23,42,0.28)] lg:group-focus-within:translate-x-0 lg:group-focus-within:-translate-y-3.5 lg:group-focus-within:scale-[1.015] ${tone.container}`}
                                >
                                    {/* Seamless curved accent: right outline on mobile, top outline on desktop */}
                                    <CardAccentBorder
                                        accentClassName={tone.accentBar}
                                        edgeClassName="border-r-[5px] lg:border-r-0 lg:border-t-[4px]"
                                    />

                                    <div className="flex flex-1 flex-col justify-between py-3 pl-3.5 pr-4 lg:px-3.5 lg:pb-0 lg:pt-3.5">
                                        <span className={`text-[10px] font-semibold uppercase tracking-wider ${tone.muted}`}>
                                            {item.label}
                                        </span>
                                        <div
                                            className={`mt-1 font-semibold tracking-tight tabular-nums lg:mt-1.5 ${
                                                item.key === "top-pick" ? "line-clamp-2 text-sm leading-snug" : "text-xl"
                                            } ${tone.title}`}
                                        >
                                            {item.value}
                                        </div>
                                        <div className={`mt-0.5 text-[11px] lg:mt-1 ${tone.muted}`}>{item.sublabel}</div>
                                    </div>
                                </article>
                            </CardHoverInfo>
                        );
                    })}
                </div>

                {/* Mobile: vertical rack rail placed on the left edge */}
                <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 left-0 z-20 w-4 rounded-l-xl border-r shadow-[2px_0_6px_rgba(15,23,42,0.14),inset_1px_0_0_rgba(255,255,255,0.45)] lg:hidden ${
                        isDarkMode ? themeDef.rackRailDark : themeDef.rackRailLight
                    }`}
                />
            </div>

            {/* Desktop: recessed horizontal bottom-slot shadow */}
            <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-4 bottom-3 hidden h-4 rounded-full blur-sm lg:block ${
                    isDarkMode ? "bg-black/60" : "bg-slate-900/10"
                }`}
            />

            {/* Desktop: horizontal rack rail placed along the bottom edge */}
            <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-1.5 bottom-1.5 z-20 hidden h-4 rounded-b-xl border-t shadow-[0_-2px_6px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.45)] lg:block ${
                    isDarkMode ? themeDef.rackRailDark : themeDef.rackRailLight
                }`}
            />
        </div>
    );
}