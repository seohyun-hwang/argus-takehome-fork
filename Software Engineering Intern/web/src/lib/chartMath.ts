import type { GraphAxisWindow } from "./appearanceSettings";
import type { PlanMetrics, WhatIfResult } from "./types";

export type VerticalAxisMetric = "median" | "tenthPercentile" | "shortfall";

export const VERTICAL_AXIS_DETAILS: Record<
    VerticalAxisMetric,
    { label: string; readValue: (metrics: PlanMetrics) => number }
> = {
    median: {
        label: "Median Ending Wealth",
        readValue: (metrics) => metrics.median_ending_balance,
    },
    tenthPercentile: {
        label: "Downside Tail (10th Percentile)",
        readValue: (metrics) => metrics.p10_ending_balance,
    },
    shortfall: {
        label: "Mean Shortfall (lower is better)",
        readValue: (metrics) => metrics.mean_shortfall,
    },
};

export interface LinearBestFitLine {
    startX: number;
    startY: number;
    endX: number;
    endY: number;
}

export interface ChartAxisScale {
    minimumHorizontal: number;
    maximumHorizontal: number;
    minimumVertical: number;
    maximumVertical: number;
    horizontalTicks: number[];
    verticalTicks: number[];
}

export function computeOrdinaryLeastSquaresLine(
    points: Array<{ horizontal: number; vertical: number }>,
): LinearBestFitLine | null {
    if (points.length < 2) return null;

    let sumX = 0;
    let sumY = 0;
    let minimumX = Infinity;
    let maximumX = -Infinity;

    for (const point of points) {
        sumX += point.horizontal;
        sumY += point.vertical;
        if (point.horizontal < minimumX) minimumX = point.horizontal;
        if (point.horizontal > maximumX) maximumX = point.horizontal;
    }

    const meanX = sumX / points.length;
    const meanY = sumY / points.length;

    let covarianceSum = 0;
    let varianceSum = 0;
    for (const point of points) {
        const deltaX = point.horizontal - meanX;
        covarianceSum += deltaX * (point.vertical - meanY);
        varianceSum += deltaX * deltaX;
    }
    if (varianceSum < 1e-12) return null;

    const slope = covarianceSum / varianceSum;
    const intercept = meanY - slope * meanX;
    return {
        startX: minimumX,
        startY: slope * minimumX + intercept,
        endX: maximumX,
        endY: slope * maximumX + intercept,
    };
}

export function computeChartAxisScale(
    visibleResults: WhatIfResult[],
    baselineMetrics: PlanMetrics,
    successThreshold: number,
    readVerticalValue: (metrics: PlanMetrics) => number,
    graphAxisWindow: GraphAxisWindow,
    includeBaseline: boolean,
    includeTarget: boolean,
): ChartAxisScale {
    const horizontalValues = [
        ...(includeBaseline ? [baselineMetrics.success_rate] : []),
        ...(includeTarget ? [successThreshold] : []),
        ...visibleResults.map((item) => item.metrics.success_rate),
    ];
    const verticalValues = [
        ...(includeBaseline ? [readVerticalValue(baselineMetrics)] : []),
        ...visibleResults.map((item) => readVerticalValue(item.metrics)),
    ];

    const safeHorizontal = horizontalValues.length > 0 ? horizontalValues : [0, 1];
    const safeVertical = verticalValues.length > 0 ? verticalValues : [0, 1_000_000];

    let minimumHorizontal: number;
    let maximumHorizontal: number;
    if (graphAxisWindow.useCustomIndependentRange) {
        minimumHorizontal = graphAxisWindow.independentMinimumPercent / 100;
        maximumHorizontal = Math.max(
            minimumHorizontal + 0.05,
            graphAxisWindow.independentMaximumPercent / 100,
        );
    } else {
        const lowX = Math.min(...safeHorizontal);
        const highX = Math.max(...safeHorizontal);
        const spanX = Math.max(0.06, highX - lowX);
        minimumHorizontal = Math.max(0, lowX - spanX * 0.12);
        maximumHorizontal = Math.min(1, highX + spanX * 0.08);
        if (maximumHorizontal <= minimumHorizontal) maximumHorizontal = Math.min(1, minimumHorizontal + 0.1);
    }

    let minimumVertical: number;
    let maximumVertical: number;
    if (graphAxisWindow.useCustomDependentRange) {
        minimumVertical = graphAxisWindow.dependentMinimumDollars;
        maximumVertical = Math.max(minimumVertical + 10_000, graphAxisWindow.dependentMaximumDollars);
    } else {
        const lowY = Math.min(...safeVertical);
        const highY = Math.max(...safeVertical);
        const spanY = Math.max(10_000, highY - lowY);
        minimumVertical = Math.max(0, lowY - spanY * 0.1);
        maximumVertical = highY + spanY * 0.12;
    }

    return {
        minimumHorizontal,
        maximumHorizontal,
        minimumVertical,
        maximumVertical,
        horizontalTicks: Array.from(
            { length: 5 },
            (_, index) => minimumHorizontal + ((maximumHorizontal - minimumHorizontal) * index) / 4,
        ),
        verticalTicks: Array.from(
            { length: 4 },
            (_, index) => minimumVertical + ((maximumVertical - minimumVertical) * index) / 3,
        ),
    };
}