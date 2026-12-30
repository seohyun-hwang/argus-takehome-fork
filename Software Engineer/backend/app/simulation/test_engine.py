"""Unit tests for vectorized withdrawals, fee drag, rebalancing, and metrics."""

from __future__ import annotations

import numpy as np
import pytest

from ..models import PlanMetrics
from ..simulation.conftest import make_plan
from ..simulation.engine import (
    compute_metric_delta,
    evaluate_option_batch,
    simulate_batch,
    summarize_metrics,
)
from ..simulation.schedules import build_batch_schedules


def test_withdrawal_follows_cash_bonds_equities_waterfall() -> None:
    returns = np.array([[[0.0, 0.10, 0.50]]], dtype=np.float64)

    # Tier 1 -> 2: Cash ($100 -> $0), then Bonds ($200 -> $100); Equities untouched ($300).
    # Post-return: $100 * 1.10 + $300 * 1.50 = $110 + $450 = $560.
    bond_draw_plan = make_plan(
        initial_cash=100.0,
        initial_bonds=200.0,
        initial_equities=300.0,
        annual_spending=200.0,
        inflation_rate=0.0,
        expense_ratio=0.0,
        rebalance_band=1.0,
        horizon_years=1,
    )
    ending, shortfall = simulate_batch(
        bond_draw_plan, build_batch_schedules(bond_draw_plan, [None]), returns
    )
    assert ending[0, 0] == pytest.approx(560.0)
    assert shortfall[0, 0] == pytest.approx(0.0)

    # Tier 1 -> 2 -> 3: Cash ($100 -> $0), Bonds ($200 -> $0), Equities ($300 -> $250).
    # Post-return: $250 * 1.50 = $375.
    equity_spillover_plan = make_plan(
        initial_cash=100.0,
        initial_bonds=200.0,
        initial_equities=300.0,
        annual_spending=350.0,
        inflation_rate=0.0,
        expense_ratio=0.0,
        rebalance_band=1.0,
        horizon_years=1,
    )
    spill_ending, spill_shortfall = simulate_batch(
        equity_spillover_plan, build_batch_schedules(equity_spillover_plan, [None]), returns
    )
    assert spill_ending[0, 0] == pytest.approx(375.0)
    assert spill_shortfall[0, 0] == pytest.approx(0.0)


def test_shortfall_accumulates_when_portfolio_depletes() -> None:
    plan = make_plan(
        initial_cash=50.0,
        initial_bonds=25.0,
        initial_equities=25.0,
        annual_spending=150.0,
        inflation_rate=0.0,
        expense_ratio=0.0,
        rebalance_band=1.0,
        horizon_years=2,
    )
    schedules = build_batch_schedules(plan, [None])
    returns = np.zeros((2, 1, 3), dtype=np.float64)

    ending, shortfall = simulate_batch(plan, schedules, returns)

    # Year 0 shortfall = $50 (depleted); Year 1 shortfall = $150 -> total $200.
    assert ending[0, 0] == pytest.approx(0.0)
    assert shortfall[0, 0] == pytest.approx(200.0)


def test_expense_ratio_applies_additively_to_bonds_and_equities_but_not_cash() -> None:
    returns = np.array([[[0.04, 0.04, 0.04]]], dtype=np.float64)

    cash_only_plan = make_plan(
        initial_cash=1_000.0,
        initial_bonds=0.0,
        initial_equities=0.0,
        annual_spending=0.0,
        expense_ratio=0.05,
        rebalance_band=1.0,
        horizon_years=1,
    )
    invested_plan = make_plan(
        initial_cash=0.0,
        initial_bonds=500.0,
        initial_equities=500.0,
        annual_spending=0.0,
        expense_ratio=0.05,
        rebalance_band=1.0,
        horizon_years=1,
    )

    cash_end, _ = simulate_batch(
        cash_only_plan, build_batch_schedules(cash_only_plan, [None]), returns
    )
    inv_end, _ = simulate_batch(
        invested_plan, build_batch_schedules(invested_plan, [None]), returns
    )

    assert cash_end[0, 0] == pytest.approx(1_040.0)
    assert inv_end[0, 0] == pytest.approx(1_000.0 * (1.0 + 0.04 - 0.05))


@pytest.mark.parametrize(
    ("rebalance_band", "expected_ending"),
    [
        (0.05, 1_125.0),  # 16.7% drift > 5% band -> rebalances to 750/750 before Year 1 crash
        (0.00, 1_125.0),  # 0% band -> rebalances on any positive drift before Year 1 crash
        (0.25, 1_000.0),  # 16.7% drift <= 25% band -> holds 500/1000 into Year 1 crash
    ],
)
def test_rebalance_band_controls_whether_drift_triggers_rebalancing(
        rebalance_band: float,
        expected_ending: float,
) -> None:
    plan = make_plan(
        initial_cash=0.0,
        initial_bonds=500.0,
        initial_equities=500.0,
        annual_spending=0.0,
        inflation_rate=0.0,
        target_cash_share=0.0,
        target_bond_share=0.5,
        target_equity_share=0.5,
        expense_ratio=0.0,
        rebalance_band=rebalance_band,
        horizon_years=2,
    )
    returns = np.array(
        [
            [[0.0, 0.0, 1.0]],   # Year 0: equities double (500/1000 -> 16.7% drift entering Year 1)
            [[0.0, 0.0, -0.5]],  # Year 1: rebalances pre-return if drift > band, then equities halve
        ],
        dtype=np.float64,
    )

    ending, _ = simulate_batch(plan, build_batch_schedules(plan, [None]), returns)
    assert ending[0, 0] == pytest.approx(expected_ending)


def test_summarize_metrics_and_compute_metric_delta() -> None:
    ending = np.array([[0.0, 100.0, 200.0, 300.0, 400.0]], dtype=np.float64)
    shortfalls = np.array([[50.0, 0.0, 0.0, 0.0, 0.0]], dtype=np.float64)

    metrics = summarize_metrics(ending, shortfalls, success_threshold=0.80)[0]
    assert metrics.success_rate == pytest.approx(0.80)
    assert metrics.median_ending_balance == pytest.approx(200.0)
    assert metrics.p10_ending_balance == pytest.approx(40.0)
    assert metrics.mean_shortfall == pytest.approx(10.0)
    assert metrics.meets_target is True

    baseline = PlanMetrics(
        success_rate=0.70,
        median_ending_balance=150.0,
        p10_ending_balance=20.0,
        mean_shortfall=25.0,
        meets_target=False,
    )
    delta = compute_metric_delta(metrics, baseline)
    assert delta.success_rate == pytest.approx(0.10)
    assert delta.median_ending_balance == pytest.approx(50.0)
    assert delta.p10_ending_balance == pytest.approx(20.0)
    assert delta.mean_shortfall == pytest.approx(-15.0)


def test_evaluate_option_batch_matches_number_of_options() -> None:
    plan = make_plan(horizon_years=3)
    returns = np.zeros((3, 10, 3), dtype=np.float64)
    results = evaluate_option_batch(plan, [None, None], returns)

    assert len(results) == 2
    assert results[0] == results[1]