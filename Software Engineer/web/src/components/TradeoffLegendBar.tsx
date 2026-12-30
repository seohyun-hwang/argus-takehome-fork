"use client";

import {
    CATEGORY_LABELS,
    type GraphColorPalette,
    type GraphLayerVisibility,
} from "@/lib/appearanceSettings";
import {
    formatCompactDollars,
    formatPercentage,
    formatSignedCompactDollars,
    formatSignedPercentagePoints,
} from "@/lib/formatting";
import type { WhatIfResult } from "@/lib/types";

interface TradeoffLegendBarProps {
    hoveredOption: WhatIfResult | null;
    isDarkMode: boolean;
    graphColors: GraphColorPalette;
    graphVisibility: GraphLayerVisibility;
    targetLineColor: string;
    onToggleLayer: (layerKey: keyof GraphLayerVisibility) => void;
}

export function TradeoffLegendBar({
                                      hoveredOption,
                                      isDarkMode,
                                      graphColors,
                                      graphVisibility,
                                      targetLineColor,
                                      onToggleLayer,
                                  }: TradeoffLegendBarProps) {
    const chipStyle = (isActive: boolean) =>
        `inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
            isActive
                ? isDarkMode
                    ? "border-slate-600/80 bg-slate-900/80 text-slate-100 hover:bg-slate-900"
                    : "border-slate-200 bg-white text-slate-800 hover:bg-slate-100"
                : isDarkMode
                    ? "border-slate-800 bg-transparent text-slate-500 line-through opacity-65"
                    : "border-slate-200/60 bg-transparent text-slate-400 line-through opacity-65"
        }`;

    return (
        <div
            className={`mt-2 flex min-h-10 flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-xs ${
                isDarkMode ? "bg-slate-800/75 text-slate-300" : "bg-slate-50/90 text-slate-600"
            }`}
        >
            {hoveredOption ? (
                <>
                    <div className={`flex items-center gap-2 font-medium ${isDarkMode ? "text-slate-100" : "text-slate-900"}`}>
            <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: graphColors[hoveredOption.option.category] }}
            />
                        <span>{hoveredOption.option.label}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span>
              Survival:{" "}
                <strong className={isDarkMode ? "text-white" : "text-slate-900"}>
                {formatPercentage(hoveredOption.metrics.success_rate, 1)}
              </strong>{" "}
                ({formatSignedPercentagePoints(hoveredOption.delta_vs_base.success_rate, 1)})
            </span>
                        <span>
              Median:{" "}
                            <strong className={isDarkMode ? "text-white" : "text-slate-900"}>
                {formatCompactDollars(hoveredOption.metrics.median_ending_balance)}
              </strong>{" "}
                            ({formatSignedCompactDollars(hoveredOption.delta_vs_base.median_ending_balance)})
            </span>
                        <span>
              10th Percentile:{" "}
                            <strong className={isDarkMode ? "text-white" : "text-slate-900"}>
                {formatCompactDollars(hoveredOption.metrics.p10_ending_balance)}
              </strong>
            </span>
                    </div>
                </>
            ) : (
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Toggle graph layers">
                    <button type="button" onClick={() => onToggleLayer("baseline")} className={chipStyle(graphVisibility.baseline)}>
                        <span className="inline-block h-2.5 w-2.5 rotate-45" style={{ backgroundColor: graphColors.baseline }} />
                        Baseline
                    </button>

                    <button type="button" onClick={() => onToggleLayer("spending_step")} className={chipStyle(graphVisibility.spending_step)}>
                        <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: graphColors.spending_step }} />
                        {CATEGORY_LABELS.spending_step.fullLabel}
                    </button>

                    <button type="button" onClick={() => onToggleLayer("allocation_step")} className={chipStyle(graphVisibility.allocation_step)}>
                        <span className="inline-block h-2.5 w-2.5 rounded-[2px]" style={{ backgroundColor: graphColors.allocation_step }} />
                        {CATEGORY_LABELS.allocation_step.fullLabel}
                    </button>

                    <button type="button" onClick={() => onToggleLayer("glidepath")} className={chipStyle(graphVisibility.glidepath)}>
            <span
                className="inline-block h-0 w-0 border-x-[5px] border-b-[9px] border-x-transparent"
                style={{ borderBottomColor: graphColors.glidepath }}
            />
                        {CATEGORY_LABELS.glidepath.fullLabel}
                    </button>

                    <button type="button" onClick={() => onToggleLayer("categoryBestFits")} className={chipStyle(graphVisibility.categoryBestFits)}>
                        <span className="inline-block w-3.5 border-t-2 border-dashed border-current" />
                        Best Fits
                    </button>

                    <button type="button" onClick={() => onToggleLayer("targetZone")} className={chipStyle(graphVisibility.targetZone)}>
                        <span className="inline-block h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: targetLineColor }} />
                        Target Zone
                    </button>
                </div>
            )}
        </div>
    );
}