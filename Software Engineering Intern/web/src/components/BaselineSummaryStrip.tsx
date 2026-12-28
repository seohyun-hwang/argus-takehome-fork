"use client";

import type { CSSProperties } from "react";
import {
    formatCompactDollars,
    formatDollars,
    formatPercentage,
    formatSignedCompactDollars,
    formatSignedPercentagePoints,
} from "@/lib/formatting";
import type { PlanMetrics, WhatIfResult } from "@/lib/types";

interface BaselineSummaryStripProps {
    baselineMetrics: PlanMetrics;
    successThreshold: number;
    passingOptionCount: number;
    totalOptionCount: number;
    topRecommendation: WhatIfResult | null;
    isDarkMode: boolean;
    cardSurfaceStyle: CSSProperties;
    onInspectOption: (resultItem: WhatIfResult) => void;
}

export function BaselineSummaryStrip({
                                         baselineMetrics,
                                         successThreshold,
                                         passingOptionCount,
                                         totalOptionCount,
                                         topRecommendation,
                                         isDarkMode,
                                         cardSurfaceStyle,
                                         onInspectOption,
                                     }: BaselineSummaryStripProps) {
    const distanceFromTarget = baselineMetrics.success_rate - successThreshold;
    const borderClass = isDarkMode ? "border-slate-700/80" : "border-slate-200/90";
    const labelClass = isDarkMode ? "text-slate-400" : "text-slate-500";
    const valueClass = isDarkMode ? "text-slate-100" : "text-slate-900";

    return (
        <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <div style={cardSurfaceStyle} className={`rounded-xl border p-4 shadow-xs ${borderClass}`}>
                    <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-medium ${labelClass}`}>Baseline Survival</span>
                        <span
                            className={
                                baselineMetrics.meets_target
                                    ? "rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 ring-1 ring-emerald-500/30 dark:text-emerald-300"
                                    : "rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-600 ring-1 ring-rose-500/30 dark:text-rose-300"
                            }
                        >
              {baselineMetrics.meets_target ? "On Target" : "Below Target"}
            </span>
                    </div>
                    <div className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${valueClass}`}>
                        {formatPercentage(baselineMetrics.success_rate, 1)}
                    </div>
                    <div className={`mt-1 text-xs tabular-nums ${labelClass}`}>
                        Target {formatPercentage(successThreshold, 0)} ({formatSignedPercentagePoints(distanceFromTarget, 1)})
                    </div>
                </div>

                <div style={cardSurfaceStyle} className={`rounded-xl border p-4 shadow-xs ${borderClass}`}>
                    <span className={`text-xs font-medium ${labelClass}`}>Median Ending Wealth</span>
                    <div
                        className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${valueClass}`}
                        title={formatDollars(baselineMetrics.median_ending_balance)}
                    >
                        {formatCompactDollars(baselineMetrics.median_ending_balance)}
                    </div>
                    <div className={`mt-1 text-xs ${labelClass}`}>50th percentile outcome</div>
                </div>

                <div style={cardSurfaceStyle} className={`rounded-xl border p-4 shadow-xs ${borderClass}`}>
                    <span className={`text-xs font-medium ${labelClass}`}>Downside Tail (10th Percentile)</span>
                    <div
                        className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${valueClass}`}
                        title={formatDollars(baselineMetrics.p10_ending_balance)}
                    >
                        {formatCompactDollars(baselineMetrics.p10_ending_balance)}
                    </div>
                    <div className={`mt-1 text-xs ${labelClass}`}>Worst 10% ending threshold</div>
                </div>

                <div style={cardSurfaceStyle} className={`rounded-xl border p-4 shadow-xs ${borderClass}`}>
                    <span className={`text-xs font-medium ${labelClass}`}>Mean Shortfall</span>
                    <div
                        className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${
                            baselineMetrics.mean_shortfall > 0 ? "text-rose-500" : valueClass
                        }`}
                        title={formatDollars(baselineMetrics.mean_shortfall)}
                    >
                        {formatCompactDollars(baselineMetrics.mean_shortfall)}
                    </div>
                    <div className={`mt-1 text-xs tabular-nums ${labelClass}`}>
                        {passingOptionCount} of {totalOptionCount} options meet target
                    </div>
                </div>
            </div>

            {topRecommendation && (
                <div
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-5 py-3.5 text-white shadow-xs ${
                        isDarkMode ? "border-slate-700/80 bg-slate-900/85" : "border-slate-800/80 bg-slate-900/90"
                    }`}
                    style={{ backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" }}
                >
                    <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
              <span className="rounded bg-emerald-400/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                Top Ranked
              </span>
                            <span className="truncate text-sm font-semibold">{topRecommendation.option.label}</span>
                        </div>
                        <p className="text-xs text-slate-300 tabular-nums">
                            Survival {formatPercentage(topRecommendation.metrics.success_rate, 1)} (
                            {formatSignedPercentagePoints(topRecommendation.delta_vs_base.success_rate, 1)}) · Median{" "}
                            {formatCompactDollars(topRecommendation.metrics.median_ending_balance)} (
                            {formatSignedCompactDollars(topRecommendation.delta_vs_base.median_ending_balance)}) · 10th
                            Percentile {formatCompactDollars(topRecommendation.metrics.p10_ending_balance)}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => onInspectOption(topRecommendation)}
                        className="shrink-0 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/20"
                    >
                        Compare Against Baseline →
                    </button>
                </div>
            )}
        </div>
    );
}