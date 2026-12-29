"""Vectorized Monte Carlo portfolio simulation engine and metric aggregation."""

from __future__ import annotations

from collections.abc import Sequence
from typing import overload

import numpy as np

from ..models import ComparisonDelta, HouseholdPlan, PlanMetrics, WhatIfOption
from .schedules import BatchSchedules, build_batch_schedules

SHORTFALL_EPSILON = 1e-9


def simulate_batch(
        plan: HouseholdPlan,
        schedules: BatchSchedules,
        return_paths: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    """Run all options and scenarios in one vectorized pass matching starter semantics.

    Returns (ending_balances, cumulative_shortfalls), each of shape (batch_size, num_scenarios).
    """
    batch_size = schedules.nominal_spending.shape[0]
    horizon_years, num_scenarios, _ = return_paths.shape

    cash = np.full((batch_size, num_scenarios), plan.initial_cash, dtype=np.float64)
    bonds = np.full((batch_size, num_scenarios), plan.initial_bonds, dtype=np.float64)
    equities = np.full((batch_size, num_scenarios), plan.initial_equities, dtype=np.float64)
    shortfall = np.zeros((batch_size, num_scenarios), dtype=np.float64)

    band = plan.rebalance_band
    fee = plan.expense_ratio

    for year in range(horizon_years):
        withdrawal = schedules.nominal_spending[:, year : year + 1]

        # 1. Fund spending in waterfall order: cash -> bonds -> equities.
        from_cash = np.minimum(cash, withdrawal)
        cash -= from_cash
        remaining = withdrawal - from_cash

        from_bonds = np.minimum(bonds, remaining)
        bonds -= from_bonds
        remaining -= from_bonds

        from_equities = np.minimum(equities, remaining)
        equities -= from_equities
        remaining -= from_equities

        shortfall_hit = remaining > SHORTFALL_EPSILON
        if np.any(shortfall_hit):
            shortfall = np.where(shortfall_hit, shortfall + remaining, shortfall)
            cash = np.where(shortfall_hit, 0.0, cash)
            bonds = np.where(shortfall_hit, 0.0, bonds)
            equities = np.where(shortfall_hit, 0.0, equities)

        # 2. Rebalance to target weights if solvent and drift exceeds band.
        total = cash + bonds + equities
        positive = total > 0.0
        safe_total = np.where(positive, total, 1.0)

        target_c = schedules.target_cash[:, year : year + 1]
        target_b = schedules.target_bonds[:, year : year + 1]
        target_e = schedules.target_equities[:, year : year + 1]

        max_drift = np.maximum(
            np.abs(cash / safe_total - target_c),
            np.maximum(
                np.abs(bonds / safe_total - target_b),
                np.abs(equities / safe_total - target_e),
            ),
        )
        rebalance_mask = positive & (max_drift > band)
        if np.any(rebalance_mask):
            cash = np.where(rebalance_mask, total * target_c, cash)
            bonds = np.where(rebalance_mask, total * target_b, bonds)
            equities = np.where(rebalance_mask, total * target_e, equities)

        # 3. Apply annual market returns and additive fund expense ratio.
        year_returns = return_paths[year]  # (num_scenarios, 3)
        cash = np.maximum(0.0, cash * (1.0 + year_returns[np.newaxis, :, 0]))
        bonds = np.maximum(0.0, bonds * (1.0 + year_returns[np.newaxis, :, 1] - fee))
        equities = np.maximum(0.0, equities * (1.0 + year_returns[np.newaxis, :, 2] - fee))

    return cash + bonds + equities, shortfall


def _summarize_batch_metrics(
        ending_balances: np.ndarray,
        shortfalls: np.ndarray,
        success_threshold: float,
) -> list[PlanMetrics]:
    """Vectorized metric summary for (batch_size, num_scenarios) simulation arrays."""
    success_rates = np.mean(shortfalls <= SHORTFALL_EPSILON, axis=1)
    medians = np.percentile(ending_balances, 50, axis=1)
    p10s = np.percentile(ending_balances, 10, axis=1)
    mean_shortfalls = np.mean(shortfalls, axis=1)

    return [
        PlanMetrics(
            success_rate=float(sr),
            meets_target=bool(sr >= success_threshold),
            median_ending_balance=float(med),
            p10_ending_balance=float(p10),
            mean_shortfall=float(ms),
        )
        for sr, med, p10, ms in zip(success_rates, medians, p10s, mean_shortfalls)
    ]


@overload
def summarize_metrics(
        ending_balances: np.ndarray,
        shortfalls: np.ndarray,
        success_threshold: float,
) -> PlanMetrics | list[PlanMetrics]: ...


def summarize_metrics(
        ending_balances: np.ndarray,
        shortfalls: np.ndarray,
        success_threshold: float,
) -> PlanMetrics | list[PlanMetrics]:
    """Summarize ending balances and shortfalls into PlanMetrics (supports 1D or 2D arrays)."""
    balances_arr = np.asarray(ending_balances, dtype=np.float64)
    shortfalls_arr = np.asarray(shortfalls, dtype=np.float64)

    if balances_arr.ndim == 1:
        success_rate = float(np.mean(shortfalls_arr <= SHORTFALL_EPSILON))
        return PlanMetrics(
            success_rate=success_rate,
            meets_target=success_rate >= success_threshold,
            median_ending_balance=float(np.percentile(balances_arr, 50)),
            p10_ending_balance=float(np.percentile(balances_arr, 10)),
            mean_shortfall=float(np.mean(shortfalls_arr)),
        )

    return _summarize_batch_metrics(balances_arr, shortfalls_arr, success_threshold)


def compute_metric_delta(candidate: PlanMetrics, base: PlanMetrics) -> ComparisonDelta:
    """Compute candidate minus baseline deltas across all headline metrics."""
    return ComparisonDelta(
        success_rate=candidate.success_rate - base.success_rate,
        median_ending_balance=candidate.median_ending_balance - base.median_ending_balance,
        p10_ending_balance=candidate.p10_ending_balance - base.p10_ending_balance,
        mean_shortfall=candidate.mean_shortfall - base.mean_shortfall,
    )


def evaluate_option_batch(
        plan: HouseholdPlan,
        options: Sequence[WhatIfOption | None],
        return_paths: np.ndarray,
) -> list[PlanMetrics]:
    """Evaluate a batch of options (use None for baseline) on shared return paths."""
    if not options:
        return []
    if return_paths.ndim != 3 or return_paths.shape[1] == 0:
        raise ValueError("return_paths must have shape (horizon_years, num_scenarios > 0, 3)")
    schedules = build_batch_schedules(plan, options)
    ending_balances, shortfalls = simulate_batch(plan, schedules, return_paths)
    return _summarize_batch_metrics(ending_balances, shortfalls, plan.success_threshold)