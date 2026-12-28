"""Vectorized Monte Carlo portfolio simulation engine and metric aggregation."""

from __future__ import annotations

from typing import Sequence
import numpy as np

from ..models import HouseholdPlan, ComparisonDelta, PlanMetrics, WhatIfOption
from .schedules import BatchSchedules, build_batch_schedules


def simulate_batch(
        plan: HouseholdPlan,
        schedules: BatchSchedules,
        return_paths: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    """Run all options and scenarios in one vectorized pass.

    Returns (ending_balances, cumulative_shortfalls), each of shape (batch_size, num_scenarios).
    """
    batch_size = schedules.nominal_spending.shape[0]
    horizon_years, num_scenarios, _ = return_paths.shape

    cash = np.full((batch_size, num_scenarios), plan.initial_cash, dtype=np.float64)
    bonds = np.full((batch_size, num_scenarios), plan.initial_bonds, dtype=np.float64)
    equities = np.full((batch_size, num_scenarios), plan.initial_equities, dtype=np.float64)
    shortfall = np.zeros((batch_size, num_scenarios), dtype=np.float64)

    fee_factor = 1.0 - plan.expense_ratio
    band = plan.rebalance_band

    for year in range(horizon_years):
        withdrawal = schedules.nominal_spending[:, year : year + 1]

        # 1. Withdraw from cash first, then pro-rata from bonds and equities.
        from_cash = np.minimum(cash, withdrawal)
        cash -= from_cash
        remaining = withdrawal - from_cash

        invested = bonds + equities
        invested_draw = np.minimum(invested, remaining)
        safe_invested = np.where(invested > 1e-9, invested, 1.0)
        bond_draw = invested_draw * (bonds / safe_invested)
        equity_draw = invested_draw - bond_draw

        bonds = np.maximum(0.0, bonds - bond_draw)
        equities = np.maximum(0.0, equities - equity_draw)
        shortfall += np.maximum(0.0, remaining - invested_draw)

        # 2. Apply annual market returns and expense ratio drag.
        year_returns = return_paths[year]  # (num_scenarios, 3)
        cash *= (1.0 + year_returns[np.newaxis, :, 0])
        bonds *= (1.0 + year_returns[np.newaxis, :, 1]) * fee_factor
        equities *= (1.0 + year_returns[np.newaxis, :, 2]) * fee_factor

        # 3. Rebalance back to targets whenever any asset drifts outside the band.
        total = cash + bonds + equities
        positive = total > 1e-9
        safe_total = np.where(positive, total, 1.0)

        target_c = schedules.target_cash[:, year : year + 1]
        target_b = schedules.target_bonds[:, year : year + 1]
        target_e = schedules.target_equities[:, year : year + 1]

        max_drift = np.maximum(
            np.abs(cash / safe_total - target_c),
            np.maximum(np.abs(bonds / safe_total - target_b), np.abs(equities / safe_total - target_e)),
        )
        rebalance_mask = positive & ((band <= 0.0) | (max_drift > band))

        cash = np.where(rebalance_mask, total * target_c, cash)
        bonds = np.where(rebalance_mask, total * target_b, bonds)
        equities = np.where(rebalance_mask, total * target_e, equities)

    return cash + bonds + equities, shortfall


def summarize_metrics(
        ending_balances: np.ndarray,
        shortfalls: np.ndarray,
        success_threshold: float,
) -> list[PlanMetrics]:
    """Convert simulated batch arrays into PlanMetrics objects."""
    success_rates = np.mean(shortfalls <= 1e-6, axis=1)
    medians = np.median(ending_balances, axis=1)
    p10s = np.percentile(ending_balances, 10, axis=1)
    mean_shortfalls = np.mean(shortfalls, axis=1)

    return [
        PlanMetrics(
            success_rate=float(success_rates[idx]),
            median_ending_balance=float(medians[idx]),
            p10_ending_balance=float(p10s[idx]),
            mean_shortfall=float(mean_shortfalls[idx]),
            meets_target=bool(success_rates[idx] >= success_threshold),
        )
        for idx in range(ending_balances.shape[0])
    ]


def evaluate_option_batch(
        plan: HouseholdPlan,
        options: Sequence[WhatIfOption | None],
        return_paths: np.ndarray,
) -> list[PlanMetrics]:
    """Build schedules, simulate the entire batch, and return PlanMetrics per option."""
    schedules = build_batch_schedules(plan, options)
    ending_balances, shortfalls = simulate_batch(plan, schedules, return_paths)
    return summarize_metrics(ending_balances, shortfalls, plan.success_threshold)


def compute_metric_delta(candidate: PlanMetrics, baseline: PlanMetrics) -> ComparisonDelta:
    """Return candidate minus baseline across all core summary metrics."""
    return ComparisonDelta(
        success_rate=candidate.success_rate - baseline.success_rate,
        median_ending_balance=candidate.median_ending_balance - baseline.median_ending_balance,
        p10_ending_balance=candidate.p10_ending_balance - baseline.p10_ending_balance,
        mean_shortfall=candidate.mean_shortfall - baseline.mean_shortfall,
    )