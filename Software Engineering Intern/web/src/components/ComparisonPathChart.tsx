"use client";

import { buildComparisonSchedule, formatCompactDollars, formatPercentage } from "@/lib/formatting";
import type { HouseholdPlan, WhatIfOption } from "@/lib/types";

interface ComparisonPathChartProps {
    plan: HouseholdPlan;
    option: WhatIfOption;
    categoryColor: string;
    isDarkMode: boolean;
}

export function ComparisonPathChart({
                                        plan,
                                        option,
                                        categoryColor,
                                        isDarkMode,
                                    }: ComparisonPathChartProps) {
    const schedulePoints = buildComparisonSchedule(plan, option);
    const isSpending = option.category === "spending_step";

    const width = 360;
    const height = 110;
    const pad = { top: 10, right: 12, bottom: 22, left: 44 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const values = schedulePoints.flatMap((pt) =>
        isSpending ? [pt.baselineSpending, pt.optionSpending] : [pt.baselineEquityShare, pt.optionEquityShare],
    );
    const minVal = isSpending ? Math.max(0, Math.min(...values) * 0.85) : 0;
    const maxVal = isSpending ? Math.max(Math.max(...values) * 1.12, 10_000) : Math.min(1, Math.max(Math.max(...values) + 0.1, 0.8));

    const mapX = (yr: number) => pad.left + (plan.horizon_years <= 1 ? 0 : (yr / (plan.horizon_years - 1)) * plotW);
    const mapY = (val: number) => pad.top + plotH - ((val - minVal) / Math.max(1e-6, maxVal - minVal)) * plotH;

    const basePath = schedulePoints
        .map((pt, idx) => `${idx === 0 ? "M" : "L"}${mapX(pt.year).toFixed(1)},${mapY(isSpending ? pt.baselineSpending : pt.baselineEquityShare).toFixed(1)}`)
        .join(" ");
    const optPath = schedulePoints
        .map((pt, idx) => `${idx === 0 ? "M" : "L"}${mapX(pt.year).toFixed(1)},${mapY(isSpending ? pt.optionSpending : pt.optionEquityShare).toFixed(1)}`)
        .join(" ");

    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between">
                <h3 className={`text-xs font-semibold uppercase tracking-wider ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                    {isSpending ? "Real Annual Spending Path" : "Target Equity Weight Path"}
                </h3>
                <div className={`flex items-center gap-3 text-[11px] ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
                    <span className="flex items-center gap-1"><span className="h-0.5 w-3 bg-slate-400" /> Baseline</span>
                    <span className="flex items-center gap-1"><span className="h-0.5 w-3" style={{ backgroundColor: categoryColor }} /> What-If</span>
                </div>
            </div>

            <div className={`rounded-lg border p-2 ${isDarkMode ? "border-slate-700 bg-slate-800/50" : "border-slate-200 bg-slate-50/60"}`}>
                <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full">
                    {[minVal, (minVal + maxVal) / 2, maxVal].map((tick, idx) => (
                        <g key={idx}>
                            <line x1={pad.left} y1={mapY(tick)} x2={width - pad.right} y2={mapY(tick)} stroke={isDarkMode ? "#334155" : "#e2e8f0"} />
                            <text x={pad.left - 6} y={mapY(tick) + 3} textAnchor="end" fill={isDarkMode ? "#94a3b8" : "#64748b"} className="text-[9px] tabular-nums">
                                {isSpending ? formatCompactDollars(tick) : formatPercentage(tick, 0)}
                            </text>
                        </g>
                    ))}
                    <path d={basePath} fill="none" stroke="#94a3b8" strokeWidth={1.75} strokeDasharray="4 3" />
                    <path d={optPath} fill="none" stroke={categoryColor} strokeWidth={2.25} />
                    <text x={pad.left} y={height - 4} fill="#94a3b8" className="text-[9px]">Year 0</text>
                    <text x={width - pad.right} y={height - 4} textAnchor="end" fill="#94a3b8" className="text-[9px]">Year {plan.horizon_years - 1}</text>
                </svg>
            </div>
        </div>
    );
}