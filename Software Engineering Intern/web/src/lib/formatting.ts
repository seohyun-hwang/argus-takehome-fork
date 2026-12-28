import type { HouseholdPlan, WhatIfOption } from "./types";

const BASIS_POINTS_PER_UNIT = 10_000;

export function formatDollars(amount: number): string {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
    }).format(amount);
}

export function formatCompactDollars(amount: number): string {
    const absoluteAmount = Math.abs(amount);
    const sign = amount < 0 ? "-" : "";
    if (absoluteAmount >= 1_000_000) {
        return `${sign}$${(absoluteAmount / 1_000_000).toFixed(2)}M`;
    }
    if (absoluteAmount >= 1_000) {
        const decimalPlaces = absoluteAmount >= 100_000 ? 0 : 1;
        return `${sign}$${(absoluteAmount / 1_000).toFixed(decimalPlaces)}k`;
    }
    return `${sign}$${Math.round(absoluteAmount)}`;
}

export function formatSignedCompactDollars(amount: number): string {
    if (Math.abs(amount) < 1) return "$0";
    return `${amount > 0 ? "+" : ""}${formatCompactDollars(amount)}`;
}

export function formatPercentage(ratio: number, decimalPlaces = 1): string {
    return `${(ratio * 100).toFixed(decimalPlaces)}%`;
}

export function formatSignedPercentagePoints(difference: number, decimalPlaces = 1): string {
    const percentageValue = difference * 100;
    if (Math.abs(percentageValue) < 0.05) return "0.0%";
    const sign = percentageValue > 0 ? "+" : "";
    return `${sign}${percentageValue.toFixed(decimalPlaces)}%`;
}

export function updateTargetEquityShare(
    currentPlan: HouseholdPlan,
    nextEquityShare: number,
): HouseholdPlan {
    const cashBasisPoints = Math.round(currentPlan.target_cash_share * BASIS_POINTS_PER_UNIT);
    const maxEquityBasisPoints = BASIS_POINTS_PER_UNIT - cashBasisPoints;
    const equityBasisPoints = Math.max(
        0,
        Math.min(maxEquityBasisPoints, Math.round(nextEquityShare * BASIS_POINTS_PER_UNIT)),
    );
    const bondBasisPoints = BASIS_POINTS_PER_UNIT - cashBasisPoints - equityBasisPoints;

    return {
        ...currentPlan,
        target_cash_share: cashBasisPoints / BASIS_POINTS_PER_UNIT,
        target_bond_share: bondBasisPoints / BASIS_POINTS_PER_UNIT,
        target_equity_share: equityBasisPoints / BASIS_POINTS_PER_UNIT,
    };
}

export function updateTargetCashShare(
    currentPlan: HouseholdPlan,
    nextCashShare: number,
): HouseholdPlan {
    const cashBasisPoints = Math.max(
        0,
        Math.min(BASIS_POINTS_PER_UNIT, Math.round(nextCashShare * BASIS_POINTS_PER_UNIT)),
    );
    const remainingBasisPoints = BASIS_POINTS_PER_UNIT - cashBasisPoints;
    const equityBasisPoints = Math.min(
        Math.round(currentPlan.target_equity_share * BASIS_POINTS_PER_UNIT),
        remainingBasisPoints,
    );
    const bondBasisPoints = remainingBasisPoints - equityBasisPoints;

    return {
        ...currentPlan,
        target_cash_share: cashBasisPoints / BASIS_POINTS_PER_UNIT,
        target_bond_share: bondBasisPoints / BASIS_POINTS_PER_UNIT,
        target_equity_share: equityBasisPoints / BASIS_POINTS_PER_UNIT,
    };
}

export interface SchedulePoint {
    year: number;
    baselineSpending: number;
    optionSpending: number;
    baselineEquityShare: number;
    optionEquityShare: number;
}

export function buildComparisonSchedule(
    plan: HouseholdPlan,
    option: WhatIfOption,
): SchedulePoint[] {
    const schedulePoints: SchedulePoint[] = [];
    const baselineCashShare = plan.target_cash_share;
    const baselineEquityShare = plan.target_equity_share;

    for (let year = 0; year < plan.horizon_years; year++) {
        let optionSpending = plan.annual_spending;
        let optionEquityShare = baselineEquityShare;

        if (option.category === "spending_step" && year >= option.year) {
            optionSpending = Math.max(0, plan.annual_spending + option.spending_delta);
        } else if (option.category === "allocation_step" && year >= option.year) {
            optionEquityShare = Math.min(option.target_equity, 1 - baselineCashShare);
        } else if (option.category === "glidepath") {
            const endingEquityShare = Math.min(option.target_equity, 1 - baselineCashShare);
            const progress = option.year <= 0 || year >= option.year ? 1 : year / option.year;
            optionEquityShare = baselineEquityShare + progress * (endingEquityShare - baselineEquityShare);
        }

        schedulePoints.push({
            year,
            baselineSpending: plan.annual_spending,
            optionSpending,
            baselineEquityShare,
            optionEquityShare,
        });
    }
    return schedulePoints;
}