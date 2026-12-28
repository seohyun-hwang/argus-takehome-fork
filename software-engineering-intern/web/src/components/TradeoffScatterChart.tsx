"use client";

import { useMemo, useState, type CSSProperties } from "react";
import type {
    GraphAxisWindow,
    GraphColorPalette,
    GraphLayerVisibility,
} from "@/lib/appearanceSettings";
import { CARD_HELP } from "@/lib/cardHelpCopy";
import { getCardTone } from "@/lib/cardTheme";
import {
    VERTICAL_AXIS_DETAILS,
    computeChartAxisScale,
    computeOrdinaryLeastSquaresLine,
    type LinearBestFitLine,
    type VerticalAxisMetric,
} from "@/lib/chartMath";
import { formatCompactDollars, formatPercentage } from "@/lib/formatting";
import type { PlanMetrics, WhatIfCategory, WhatIfResult } from "@/lib/types";
import type { VisualThemeId } from "@/lib/visualThemes";
import { CardAccentBorder } from "./CardAccentBorder";
import { CardClickInfoButton } from "./CardInfoPopover";
import { TradeoffLegendBar } from "./TradeoffLegendBar";

interface TradeoffScatterChartProps {
    results: WhatIfResult[];
    baselineMetrics: PlanMetrics;
    successThreshold: number;
    selectedOptionId: string | null;
    topRecommendationId: string | null;
    isDarkMode: boolean;
    visualTheme?: VisualThemeId;
    cardSurfaceStyle: CSSProperties;
    graphColors: GraphColorPalette;
    graphVisibility: GraphLayerVisibility;
    graphAxisWindow: GraphAxisWindow;
    onToggleLayer: (layerKey: keyof GraphLayerVisibility) => void;
    onResetAxisWindow: () => void;
    onSelectOption: (resultItem: WhatIfResult) => void;
}

const CHART_WIDTH = 760;
const CHART_HEIGHT = 305;
const PADDING = { top: 20, right: 24, bottom: 44, left: 72 };
const PLOT_WIDTH = CHART_WIDTH - PADDING.left - PADDING.right;
const PLOT_HEIGHT = CHART_HEIGHT - PADDING.top - PADDING.bottom;
const SMOOTH_MOTION = "transform 450ms cubic-bezier(0.22, 1, 0.36, 1)";
const CATEGORIES: WhatIfCategory[] = ["spending_step", "allocation_step", "glidepath"];

export function TradeoffScatterChart({
                                         results,
                                         baselineMetrics,
                                         successThreshold,
                                         selectedOptionId,
                                         topRecommendationId,
                                         isDarkMode,
                                         visualTheme,
                                         cardSurfaceStyle,
                                         graphColors,
                                         graphVisibility,
                                         graphAxisWindow,
                                         onToggleLayer,
                                         onResetAxisWindow,
                                         onSelectOption,
                                     }: TradeoffScatterChartProps) {
    const [verticalAxisMetric, setVerticalAxisMetric] = useState<VerticalAxisMetric>("median");
    const [hoveredOption, setHoveredOption] = useState<WhatIfResult | null>(null);
    const readVerticalValue = VERTICAL_AXIS_DETAILS[verticalAxisMetric].readValue;
    const tone = getCardTone("heroGraph", isDarkMode, visualTheme);

    const visibleResults = useMemo(
        () =>
            results.filter(
                (item) =>
                    graphVisibility[item.option.category] &&
                    (graphVisibility.belowTargetPoints || item.metrics.meets_target),
            ),
        [results, graphVisibility],
    );

    const scale = useMemo(
        () =>
            computeChartAxisScale(
                visibleResults,
                baselineMetrics,
                successThreshold,
                readVerticalValue,
                graphAxisWindow,
                graphVisibility.baseline,
                graphVisibility.targetZone,
            ),
        [
            visibleResults,
            baselineMetrics,
            successThreshold,
            readVerticalValue,
            graphAxisWindow,
            graphVisibility.baseline,
            graphVisibility.targetZone,
        ],
    );

    const mapX = (rate: number) =>
        PADDING.left +
        ((rate - scale.minimumHorizontal) /
            Math.max(1e-6, scale.maximumHorizontal - scale.minimumHorizontal)) *
        PLOT_WIDTH;
    const mapY = (dollars: number) =>
        PADDING.top +
        PLOT_HEIGHT -
        ((dollars - scale.minimumVertical) /
            Math.max(1e-6, scale.maximumVertical - scale.minimumVertical)) *
        PLOT_HEIGHT;

    const categoryBestFits = useMemo(() => {
        if (!graphVisibility.categoryBestFits) return [];
        return CATEGORIES.filter((cat) => graphVisibility[cat])
            .map((category) => {
                const pts = visibleResults
                    .filter((item) => item.option.category === category)
                    .map((item) => ({
                        horizontal: item.metrics.success_rate,
                        vertical: readVerticalValue(item.metrics),
                    }));
                const line = computeOrdinaryLeastSquaresLine(pts);
                return line ? { category, line } : null;
            })
            .filter((entry): entry is { category: WhatIfCategory; line: LinearBestFitLine } => entry !== null);
    }, [visibleResults, graphVisibility, readVerticalValue]);

    const overallBestFit = useMemo(() => {
        if (!graphVisibility.overallBestFit) return null;
        return computeOrdinaryLeastSquaresLine(
            visibleResults.map((item) => ({
                horizontal: item.metrics.success_rate,
                vertical: readVerticalValue(item.metrics),
            })),
        );
    }, [visibleResults, graphVisibility.overallBestFit, readVerticalValue]);

    const thresholdX = mapX(successThreshold);
    const clampedThresholdX = Math.min(PADDING.left + PLOT_WIDTH, Math.max(PADDING.left, thresholdX));
    const showThresholdLine =
        graphVisibility.targetZone && thresholdX >= PADDING.left && thresholdX <= PADDING.left + PLOT_WIDTH;
    const baselineX = mapX(baselineMetrics.success_rate);
    const baselineY = mapY(readVerticalValue(baselineMetrics));
    const hasCustomWindow =
        graphAxisWindow.useCustomIndependentRange || graphAxisWindow.useCustomDependentRange;
    const targetColor = isDarkMode ? "#34d399" : "#059669";

    return (
        <section
            style={cardSurfaceStyle}
            className={`relative overflow-visible rounded-2xl border ${tone.container}`}
        >
            <CardAccentBorder accentClassName={tone.accentBar} />

            <div className="p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className={`text-base font-bold tracking-tight ${tone.title}`}>
                                Trade-Off Frontier
                            </h2>
                            <CardClickInfoButton
                                align="left"
                                help={CARD_HELP.tradeoffGraph}
                                isDarkMode={isDarkMode}
                            />
                            {hasCustomWindow && (
                                <button
                                    type="button"
                                    onClick={onResetAxisWindow}
                                    className="rounded-full border border-sky-500/30 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-sky-600 dark:text-sky-300"
                                >
                                    Custom Window · Reset Zoom
                                </button>
                            )}
                        </div>
                        <p className={`mt-0.5 text-xs ${tone.muted}`}>
                            Click legend items below to toggle layers · click any point to inspect
                        </p>
                    </div>

                    <div
                        className={`inline-flex rounded-lg border p-0.5 text-xs ${
                            isDarkMode ? "border-indigo-500/30 bg-slate-900/80" : "border-indigo-200/80 bg-indigo-50/70"
                        }`}
                        role="group"
                        aria-label="Chart vertical axis metric"
                    >
                        {(
                            [
                                ["median", "Median"],
                                ["tenthPercentile", "10th Percentile"],
                                ["shortfall", "Shortfall"],
                            ] as const
                        ).map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                data-flat={verticalAxisMetric === key ? undefined : "true"}
                                onClick={() => setVerticalAxisMetric(key)}
                                className={`rounded-md px-2.5 py-1 font-medium transition ${
                                    verticalAxisMetric === key
                                        ? isDarkMode
                                            ? "border border-indigo-400/40 bg-indigo-600 text-white"
                                            : "border border-indigo-200 bg-white text-indigo-950"
                                        : isDarkMode
                                            ? "text-slate-400 hover:text-slate-100"
                                            : "text-slate-600 hover:text-indigo-950"
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </div>

                <svg
                    data-pdf-chart="tradeoff-scatter"
                    viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
                    className="h-auto w-full select-none overflow-visible"
                >
                    <defs>
                        <clipPath id="tradeoff-plot-clip">
                            <rect x={PADDING.left} y={PADDING.top} width={PLOT_WIDTH} height={PLOT_HEIGHT} />
                        </clipPath>
                    </defs>

                    {graphVisibility.targetZone && (
                        <g clipPath="url(#tradeoff-plot-clip)">
                            <rect
                                x={0}
                                y={PADDING.top}
                                width={PLOT_WIDTH}
                                height={PLOT_HEIGHT}
                                fill={isDarkMode ? "#064e3b" : "#ecfdf5"}
                                opacity={isDarkMode ? 0.38 : 0.72}
                                style={{ transform: `translateX(${clampedThresholdX}px)`, transition: SMOOTH_MOTION }}
                            />
                        </g>
                    )}

                    {scale.verticalTicks.map((val, idx) => (
                        <g key={`v-${idx}`}>
                            <line x1={PADDING.left} y1={mapY(val)} x2={PADDING.left + PLOT_WIDTH} y2={mapY(val)} stroke={isDarkMode ? "#334155" : "#e2e8f0"} />
                            <text x={PADDING.left - 10} y={mapY(val) + 4} textAnchor="end" fill={isDarkMode ? "#94a3b8" : "#64748b"} className="text-[10px] tabular-nums">
                                {formatCompactDollars(val)}
                            </text>
                        </g>
                    ))}

                    {scale.horizontalTicks.map((val, idx) => (
                        <g key={`h-${idx}`}>
                            <line x1={mapX(val)} y1={PADDING.top} x2={mapX(val)} y2={PADDING.top + PLOT_HEIGHT} stroke={isDarkMode ? "#1e293b" : "#f1f5f9"} />
                            <text x={mapX(val)} y={PADDING.top + PLOT_HEIGHT + 18} textAnchor="middle" fill={isDarkMode ? "#94a3b8" : "#64748b"} className="text-[10px] tabular-nums">
                                {formatPercentage(val, 0)}
                            </text>
                        </g>
                    ))}

                    <g style={{ transform: `translateX(${clampedThresholdX}px)`, opacity: showThresholdLine ? 1 : 0, transition: `${SMOOTH_MOTION}, opacity 250ms ease` }}>
                        <line x1={0} y1={PADDING.top} x2={0} y2={PADDING.top + PLOT_HEIGHT} stroke={targetColor} strokeWidth={1.5} strokeDasharray="4 4" />
                        <text x={clampedThresholdX > PADDING.left + PLOT_WIDTH - 88 ? -6 : 6} y={PADDING.top + 12} textAnchor={clampedThresholdX > PADDING.left + PLOT_WIDTH - 88 ? "end" : "start"} fill={targetColor} className="text-[10px] font-semibold">
                            Target {formatPercentage(successThreshold, 0)}
                        </text>
                    </g>

                    <g clipPath="url(#tradeoff-plot-clip)">
                        {graphVisibility.baseline && (
                            <>
                                <g style={{ transform: `translateX(${baselineX}px)`, transition: SMOOTH_MOTION }}>
                                    <line x1={0} y1={PADDING.top} x2={0} y2={PADDING.top + PLOT_HEIGHT} stroke={graphColors.baseline} strokeOpacity={0.45} strokeDasharray="2 3" />
                                </g>
                                <g style={{ transform: `translateY(${baselineY}px)`, transition: SMOOTH_MOTION }}>
                                    <line x1={PADDING.left} y1={0} x2={PADDING.left + PLOT_WIDTH} y2={0} stroke={graphColors.baseline} strokeOpacity={0.45} strokeDasharray="2 3" />
                                </g>
                            </>
                        )}

                        {categoryBestFits.map(({ category, line }) => (
                            <line key={category} x1={mapX(line.startX)} y1={mapY(line.startY)} x2={mapX(line.endX)} y2={mapY(line.endY)} stroke={graphColors[category]} strokeWidth={2} strokeDasharray="6 3" strokeOpacity={0.85} style={{ transition: "all 400ms cubic-bezier(0.22, 1, 0.36, 1)" }} />
                        ))}

                        {overallBestFit && (
                            <line x1={mapX(overallBestFit.startX)} y1={mapY(overallBestFit.startY)} x2={mapX(overallBestFit.endX)} y2={mapY(overallBestFit.endY)} stroke={isDarkMode ? "#f8fafc" : "#0f172a"} strokeWidth={2.2} strokeDasharray="3 3" strokeOpacity={0.75} style={{ transition: "all 400ms cubic-bezier(0.22, 1, 0.36, 1)" }} />
                        )}

                        {visibleResults.map((item) => {
                            const x = mapX(item.metrics.success_rate);
                            const y = mapY(readVerticalValue(item.metrics));
                            const active = item.option.id === selectedOptionId || hoveredOption?.option.id === item.option.id;
                            const isTop = item.option.id === topRecommendationId;
                            const color = graphColors[item.option.category];
                            const fillOpacity = item.metrics.meets_target ? 0.92 : 0.36;
                            const stroke = item.metrics.meets_target ? (isDarkMode ? "#0f172a" : "#ffffff") : color;

                            return (
                                <g
                                    key={item.option.id}
                                    className="cursor-pointer"
                                    style={{ transform: `translate(${x}px, ${y}px)`, transition: SMOOTH_MOTION }}
                                    onMouseEnter={() => setHoveredOption(item)}
                                    onMouseLeave={() => setHoveredOption((cur) => (cur?.option.id === item.option.id ? null : cur))}
                                    onClick={() => onSelectOption(item)}
                                >
                                    {(active || isTop) && (
                                        <circle cx={0} cy={0} r={item.option.id === selectedOptionId ? 10.5 : 8.5} fill="none" stroke={item.option.id === selectedOptionId ? graphColors.baseline : isTop ? targetColor : color} strokeWidth={1.8} />
                                    )}
                                    <g style={{ transform: `scale(${active ? 1.32 : 1})`, transition: "transform 160ms ease" }}>
                                        {item.option.category === "spending_step" && <circle cx={0} cy={0} r={4.5} fill={color} fillOpacity={fillOpacity} stroke={stroke} strokeWidth={1.1} />}
                                        {item.option.category === "allocation_step" && <rect x={-4} y={-4} width={8} height={8} rx={1} fill={color} fillOpacity={fillOpacity} stroke={stroke} strokeWidth={1.1} />}
                                        {item.option.category === "glidepath" && <polygon points="0,-5.3 5,4 -5,4" fill={color} fillOpacity={fillOpacity} stroke={stroke} strokeWidth={1.1} />}
                                    </g>
                                </g>
                            );
                        })}

                        {graphVisibility.baseline && (
                            <g style={{ transform: `translate(${baselineX}px, ${baselineY}px)`, transition: SMOOTH_MOTION }}>
                                <polygon points="0,-7.5 7.5,0 0,7.5 -7.5,0" fill={graphColors.baseline} stroke={isDarkMode ? "#0f172a" : "#ffffff"} strokeWidth={1.8} />
                            </g>
                        )}
                    </g>

                    <text x={PADDING.left + PLOT_WIDTH / 2} y={CHART_HEIGHT - 4} textAnchor="middle" fill={isDarkMode ? "#cbd5e1" : "#475569"} className="text-[11px] font-medium">
                        Retirement Survival Probability
                    </text>
                    <text x={14} y={PADDING.top + PLOT_HEIGHT / 2} textAnchor="middle" fill={isDarkMode ? "#cbd5e1" : "#475569"} transform={`rotate(-90, 14, ${PADDING.top + PLOT_HEIGHT / 2})`} className="text-[11px] font-medium">
                        {VERTICAL_AXIS_DETAILS[verticalAxisMetric].label}
                    </text>
                </svg>

                <TradeoffLegendBar
                    hoveredOption={hoveredOption}
                    isDarkMode={isDarkMode}
                    graphColors={graphColors}
                    graphVisibility={graphVisibility}
                    targetLineColor={targetColor}
                    onToggleLayer={onToggleLayer}
                />
            </div>
        </section>
    );
}