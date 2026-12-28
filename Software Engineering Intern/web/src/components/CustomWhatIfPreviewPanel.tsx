"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { runPreview } from "@/lib/api";
import { CARD_HELP } from "@/lib/cardHelpCopy";
import { getCardTone } from "@/lib/cardTheme";
import {
    formatCompactDollars,
    formatPercentage,
    formatSignedCompactDollars,
    formatSignedPercentagePoints,
} from "@/lib/formatting";
import type { HouseholdPlan, PreviewResponse, WhatIfCategory, WhatIfOption } from "@/lib/types";
import { CardAccentBorder } from "./CardAccentBorder";
import { CardClickInfoButton } from "./CardInfoPopover";

interface CustomWhatIfPreviewPanelProps {
    plan: HouseholdPlan;
    scenarioCount: number;
    randomSeed: number;
    isDarkMode: boolean;
    cardSurfaceStyle: CSSProperties;
}

export function CustomWhatIfPreviewPanel({
                                             plan,
                                             scenarioCount,
                                             randomSeed,
                                             isDarkMode,
                                             cardSurfaceStyle,
                                         }: CustomWhatIfPreviewPanelProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [category, setCategory] = useState<WhatIfCategory>("spending_step");
    const [effectiveYear, setEffectiveYear] = useState(4);
    const [spendingChange, setSpendingChange] = useState(-5_000);
    const [targetEquityPct, setTargetEquityPct] = useState(45);
    const [preview, setPreview] = useState<PreviewResponse | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const latestRequest = useRef(0);
    const abortRef = useRef<AbortController | null>(null);
    const tone = getCardTone("neutral", isDarkMode);

    const boundedYear = Math.min(effectiveYear, Math.max(0, plan.horizon_years - 1));
    const maxEquityPct = Math.round((1 - plan.target_cash_share) * 100);
    const boundedEquityPct = Math.min(targetEquityPct, maxEquityPct);

    const customOption: WhatIfOption = useMemo(() => {
        if (category === "spending_step") {
            const sign = spendingChange >= 0 ? "+" : "-";
            return {
                id: "custom_preview",
                label: `Custom: ${sign}${formatCompactDollars(Math.abs(spendingChange))}/yr from year ${boundedYear}`,
                category: "spending_step",
                year: boundedYear,
                spending_delta: spendingChange,
            };
        }
        if (category === "allocation_step") {
            return {
                id: "custom_preview",
                label: `Custom: Shift to ${boundedEquityPct}% equities in year ${boundedYear}`,
                category: "allocation_step",
                year: boundedYear,
                target_equity: boundedEquityPct / 100,
            };
        }
        return {
            id: "custom_preview",
            label: `Custom: Glide to ${boundedEquityPct}% equities by year ${boundedYear}`,
            category: "glidepath",
            year: boundedYear,
            target_equity: boundedEquityPct / 100,
        };
    }, [category, boundedYear, spendingChange, boundedEquityPct]);

    useEffect(() => {
        if (!isOpen) return;
        const timer = window.setTimeout(async () => {
            abortRef.current?.abort();
            const controller = new AbortController();
            abortRef.current = controller;
            const reqId = ++latestRequest.current;
            setIsLoading(true);
            setErrorMessage(null);
            try {
                const res = await runPreview(
                    { plan, option: customOption, num_scenarios: scenarioCount, seed: randomSeed },
                    controller.signal,
                );
                if (!controller.signal.aborted && reqId === latestRequest.current) setPreview(res);
            } catch (err) {
                if (!controller.signal.aborted && reqId === latestRequest.current) {
                    setErrorMessage(err instanceof Error ? err.message : String(err));
                }
            } finally {
                if (!controller.signal.aborted && reqId === latestRequest.current) setIsLoading(false);
            }
        }, 50);
        return () => window.clearTimeout(timer);
    }, [isOpen, plan, customOption, scenarioCount, randomSeed]);

    useEffect(() => () => abortRef.current?.abort(), []);

    const borderClass = isDarkMode ? "border-slate-700/80" : "border-slate-200/90";

    return (
        <section
            style={cardSurfaceStyle}
            className={`relative overflow-visible rounded-2xl border ${tone.container}`}
        >
            <CardAccentBorder accentClassName={tone.accentBar} />

            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className={`text-sm font-semibold ${tone.title}`}>Custom What-If Builder</h2>
                        <CardClickInfoButton
                            align="left"
                            help={CARD_HELP.customBuilder}
                            isDarkMode={isDarkMode}
                        />
                        <span className="rounded-full border border-sky-500/30 bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-600 dark:text-sky-300">
                            Single-Option Preview
                        </span>
                    </div>
                    <p className={`mt-0.5 text-xs ${tone.muted}`}>
                        Test any custom spending change, equity shift, or glidepath outside the 120-option catalog
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => setIsOpen((open) => !open)}
                    aria-expanded={isOpen}
                    className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                        isDarkMode
                            ? "border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700"
                            : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                >
                    {isOpen ? "Hide" : "Open Builder"}
                </button>
            </div>

            {isOpen && (
                <div className={`grid gap-5 border-t px-5 py-4 md:grid-cols-12 ${borderClass}`}>
                    <div className="space-y-4 md:col-span-6">
                        <div className={`inline-flex rounded-lg border p-0.5 text-xs ${isDarkMode ? "border-slate-700 bg-slate-800/80" : "border-slate-200 bg-slate-50"}`}>
                            {(
                                [
                                    ["spending_step", "Spending Step"],
                                    ["allocation_step", "Allocation Shift"],
                                    ["glidepath", "Glidepath"],
                                ] as const
                            ).map(([key, label]) => (
                                <button
                                    key={key}
                                    type="button"
                                    data-flat={category === key ? undefined : "true"}
                                    onClick={() => setCategory(key)}
                                    className={`rounded-md px-2.5 py-1 font-medium transition ${
                                        category === key
                                            ? isDarkMode
                                                ? "border border-slate-600 bg-slate-950 text-white"
                                                : "border border-slate-200 bg-white text-slate-900"
                                            : tone.muted
                                    }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>

                        <div className="space-y-1">
                            <div className="flex justify-between text-xs">
                                <label htmlFor="custom-year" className={`font-medium ${tone.title}`}>
                                    {category === "glidepath" ? "Target Year" : "Effective Year"}
                                </label>
                                <span className={`font-semibold tabular-nums ${tone.title}`}>Year {boundedYear}</span>
                            </div>
                            <input id="custom-year" type="range" min={0} max={Math.max(1, plan.horizon_years - 1)} step={1} value={boundedYear} onChange={(e) => setEffectiveYear(Number(e.target.value))} className="fintech-slider w-full" />
                        </div>

                        {category === "spending_step" ? (
                            <div className="space-y-1">
                                <div className="flex justify-between text-xs">
                                    <label htmlFor="custom-spend" className={`font-medium ${tone.title}`}>Annual Spending Change</label>
                                    <span className={`font-semibold tabular-nums ${tone.title}`}>{formatSignedCompactDollars(spendingChange)}/yr</span>
                                </div>
                                <input id="custom-spend" type="range" min={-30_000} max={30_000} step={500} value={spendingChange} onChange={(e) => setSpendingChange(Number(e.target.value))} className="fintech-slider w-full" />
                            </div>
                        ) : (
                            <div className="space-y-1">
                                <div className="flex justify-between text-xs">
                                    <label htmlFor="custom-eq" className={`font-medium ${tone.title}`}>Target Equity Weight</label>
                                    <span className="font-semibold text-blue-500 tabular-nums">{boundedEquityPct}%</span>
                                </div>
                                <input id="custom-eq" type="range" min={0} max={maxEquityPct} step={1} value={boundedEquityPct} onChange={(e) => setTargetEquityPct(Number(e.target.value))} className="fintech-slider w-full" />
                            </div>
                        )}
                    </div>

                    <div className={`flex flex-col justify-between rounded-xl border p-4 md:col-span-6 ${isDarkMode ? "border-slate-700 bg-slate-800/60" : "border-slate-200 bg-slate-50/70"}`}>
                        {errorMessage ? (
                            <p className="text-xs text-rose-500">{errorMessage}</p>
                        ) : preview ? (
                            <>
                                <div className="flex items-center justify-between gap-2">
                                    <span className={`text-xs font-semibold ${tone.title}`}>{customOption.label}</span>
                                    <span className={preview.result.metrics.meets_target ? "rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300" : "rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-300"}>
                                        {preview.result.metrics.meets_target ? "Meets Target" : "Below Target"}
                                    </span>
                                </div>
                                <div className="mt-3 grid grid-cols-2 gap-3 tabular-nums">
                                    <div>
                                        <div className={`text-[11px] ${tone.muted}`}>Survival</div>
                                        <div className={`text-base font-bold ${tone.title}`}>{formatPercentage(preview.result.metrics.success_rate, 1)}</div>
                                        <div className={`text-[11px] ${tone.muted}`}>{formatSignedPercentagePoints(preview.result.delta_vs_base.success_rate, 1)}</div>
                                    </div>
                                    <div>
                                        <div className={`text-[11px] ${tone.muted}`}>Median Ending</div>
                                        <div className={`text-base font-bold ${tone.title}`}>{formatCompactDollars(preview.result.metrics.median_ending_balance)}</div>
                                        <div className={`text-[11px] ${tone.muted}`}>{formatSignedCompactDollars(preview.result.delta_vs_base.median_ending_balance)}</div>
                                    </div>
                                    <div>
                                        <div className={`text-[11px] ${tone.muted}`}>10th Percentile</div>
                                        <div className={`text-sm font-semibold ${tone.title}`}>{formatCompactDollars(preview.result.metrics.p10_ending_balance)}</div>
                                    </div>
                                    <div>
                                        <div className={`text-[11px] ${tone.muted}`}>Mean Shortfall</div>
                                        <div className={`text-sm font-semibold ${tone.title}`}>{formatCompactDollars(preview.result.metrics.mean_shortfall)}</div>
                                    </div>
                                </div>
                                <div className={`mt-3 flex justify-between border-t pt-2 text-[11px] tabular-nums ${borderClass} ${tone.muted}`}>
                                    <span>{preview.num_scenarios.toLocaleString()} scenarios</span>
                                    <span>{isLoading ? "Please wait..." : `${preview.elapsed_ms.toFixed(1)} ms simulation`}</span>
                                </div>
                            </>
                        ) : (
                            <p className={`text-xs ${tone.muted}`}>Please wait...</p>
                        )}
                    </div>
                </div>
            )}
        </section>
    );
}