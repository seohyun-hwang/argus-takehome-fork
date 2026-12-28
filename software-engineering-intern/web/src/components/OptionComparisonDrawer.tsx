"use client";

import { useEffect } from "react";
import {
    CATEGORY_LABELS,
    buildCategoryBadgeStyle,
    type GraphColorPalette,
} from "@/lib/appearanceSettings";
import {
    formatCompactDollars,
    formatDollars,
    formatPercentage,
    formatSignedCompactDollars,
    formatSignedPercentagePoints,
} from "@/lib/formatting";
import type { HouseholdPlan, PlanMetrics, WhatIfResult } from "@/lib/types";
import { ComparisonPathChart } from "./ComparisonPathChart";

interface OptionComparisonDrawerProps {
    selectedResult: WhatIfResult | null;
    baselineMetrics: PlanMetrics | null;
    plan: HouseholdPlan;
    isDarkMode: boolean;
    graphColors: GraphColorPalette;
    onClose: () => void;
}

export function OptionComparisonDrawer({
                                           selectedResult,
                                           baselineMetrics,
                                           plan,
                                           isDarkMode,
                                           graphColors,
                                           onClose,
                                       }: OptionComparisonDrawerProps) {
    useEffect(() => {
        if (!selectedResult) return;
        const handleEsc = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", handleEsc);
        return () => window.removeEventListener("keydown", handleEsc);
    }, [selectedResult, onClose]);

    if (!selectedResult || !baselineMetrics) return null;

    const { option, metrics, delta_vs_base: diff } = selectedResult;
    const categoryColor = graphColors[option.category];
    const maxWealth = Math.max(
        1,
        baselineMetrics.median_ending_balance,
        metrics.median_ending_balance,
        baselineMetrics.p10_ending_balance,
        metrics.p10_ending_balance,
    );

    const rows = [
        { label: "Survival Probability", base: formatPercentage(baselineMetrics.success_rate, 2), opt: formatPercentage(metrics.success_rate, 2), delta: formatSignedPercentagePoints(diff.success_rate, 2), good: diff.success_rate >= 0, neutral: Math.abs(diff.success_rate) < 1e-6 },
        { label: "Median Ending Wealth", base: formatDollars(baselineMetrics.median_ending_balance), opt: formatDollars(metrics.median_ending_balance), delta: formatSignedCompactDollars(diff.median_ending_balance), good: diff.median_ending_balance >= 0, neutral: Math.abs(diff.median_ending_balance) < 1 },
        { label: "Downside Tail (10th)", base: formatDollars(baselineMetrics.p10_ending_balance), opt: formatDollars(metrics.p10_ending_balance), delta: formatSignedCompactDollars(diff.p10_ending_balance), good: diff.p10_ending_balance >= 0, neutral: Math.abs(diff.p10_ending_balance) < 1 },
        { label: "Mean Shortfall", base: formatDollars(baselineMetrics.mean_shortfall), opt: formatDollars(metrics.mean_shortfall), delta: formatSignedCompactDollars(diff.mean_shortfall), good: diff.mean_shortfall <= 0, neutral: Math.abs(diff.mean_shortfall) < 1 },
    ];

    const borderClass = isDarkMode ? "border-slate-700/80" : "border-slate-200";
    const strongText = isDarkMode ? "text-slate-100" : "text-slate-900";
    const mutedText = isDarkMode ? "text-slate-400" : "text-slate-500";

    return (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/35 backdrop-blur-xs" onClick={onClose} role="dialog" aria-modal="true">
            <div
                className={`flex h-full w-full max-w-md flex-col overflow-y-auto shadow-2xl ring-1 ${isDarkMode ? "bg-slate-900/95 text-slate-100 ring-slate-700" : "bg-white/95 text-slate-900 ring-slate-200"}`}
                style={{ backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)" }}
                onClick={(e) => e.stopPropagation()}
            >
                <div className={`flex items-start justify-between gap-3 border-b px-6 py-5 ${borderClass}`}>
                    <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
              <span style={buildCategoryBadgeStyle(categoryColor, isDarkMode)} className="rounded border px-2 py-0.5 text-[11px] font-semibold">
                {CATEGORY_LABELS[option.category].fullLabel}
              </span>
                            <span className={metrics.meets_target ? "rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300" : "rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-300"}>
                {metrics.meets_target ? `Meets ${formatPercentage(plan.success_threshold, 0)}` : `Below ${formatPercentage(plan.success_threshold, 0)}`}
              </span>
                        </div>
                        <h2 className={`text-base font-semibold ${strongText}`}>{option.label}</h2>
                        <p className="font-mono text-[11px] text-slate-400">Identifier: {option.id}</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Close drawer" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-500/15">✕</button>
                </div>

                <div className="space-y-6 px-6 py-5">
                    <div className={`overflow-hidden rounded-lg border ${borderClass}`}>
                        <table className="w-full text-xs">
                            <thead className={`border-b text-[11px] ${isDarkMode ? "border-slate-700 bg-slate-800/80 text-slate-400" : "border-slate-200 bg-slate-50 text-slate-500"}`}>
                            <tr>
                                <th className="px-3 py-2 text-left font-medium">Metric</th>
                                <th className="px-3 py-2 text-right font-medium">Baseline</th>
                                <th className="px-3 py-2 text-right font-medium">What-If</th>
                                <th className="px-3 py-2 text-right font-medium">Diff</th>
                            </tr>
                            </thead>
                            <tbody className={`divide-y tabular-nums ${isDarkMode ? "divide-slate-800" : "divide-slate-100"}`}>
                            {rows.map((row) => (
                                <tr key={row.label}>
                                    <td className={`px-3 py-2.5 font-medium ${strongText}`}>{row.label}</td>
                                    <td className={`px-3 py-2.5 text-right ${mutedText}`}>{row.base}</td>
                                    <td className={`px-3 py-2.5 text-right font-semibold ${strongText}`}>{row.opt}</td>
                                    <td className={`whitespace-nowrap px-3 py-2.5 text-right font-semibold ${row.neutral ? "text-slate-400" : row.good ? (isDarkMode ? "text-emerald-400" : "text-emerald-700") : (isDarkMode ? "text-rose-400" : "text-rose-600")}`}>
                                        {row.delta}
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>

                    <div className="space-y-3">
                        <h3 className={`text-xs font-semibold uppercase tracking-wider ${mutedText}`}>
                            Ending Balance Range (10th Percentile → Median)
                        </h3>
                        {[
                            { name: "Baseline", m: baselineMetrics, color: graphColors.baseline },
                            { name: "Selected Option", m: metrics, color: categoryColor },
                        ].map((bar) => {
                            const p10Pct = (bar.m.p10_ending_balance / maxWealth) * 100;
                            const medPct = (bar.m.median_ending_balance / maxWealth) * 100;
                            return (
                                <div key={bar.name} className="space-y-1">
                                    <div className="flex justify-between text-xs tabular-nums">
                                        <span className={`font-medium ${strongText}`}>{bar.name}</span>
                                        <span className={mutedText}>
                      10th {formatCompactDollars(bar.m.p10_ending_balance)} · Median <strong className={strongText}>{formatCompactDollars(bar.m.median_ending_balance)}</strong>
                    </span>
                                    </div>
                                    <div className={`relative h-3 w-full rounded-full ${isDarkMode ? "bg-slate-800" : "bg-slate-100"}`}>
                                        <div className="absolute top-0 h-3 rounded-full opacity-30 transition-all duration-300" style={{ width: `${medPct}%`, backgroundColor: bar.color }} />
                                        <div className="absolute top-0.5 h-2 rounded-full transition-all duration-300" style={{ left: `${p10Pct}%`, width: `${Math.max(1.5, medPct - p10Pct)}%`, backgroundColor: bar.color }} />
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <ComparisonPathChart plan={plan} option={option} categoryColor={categoryColor} isDarkMode={isDarkMode} />
                </div>
            </div>
        </div>
    );
}