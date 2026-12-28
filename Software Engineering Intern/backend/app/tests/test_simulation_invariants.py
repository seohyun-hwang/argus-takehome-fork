"""
In-process verification suite for the Monte Carlo retirement simulation engine.

First run (records golden baseline):
    cd backend
    UPDATE_GOLDEN=1 pytest -v tests/test_simulation_invariants.py

Subsequent runs (fails on silent numerical or ranking drift):
    cd backend
    pytest -v tests/test_simulation_invariants.py
"""

from __future__ import annotations

import dataclasses
import json
import math
import os
from pathlib import Path
from typing import Any

import numpy as np
import pytest

from app.models import HouseholdPlan, WhatIfOption
from app.scenarios import default_what_if_options, get_prepared_returns
from app.simulation import evaluate_option_batch, generate_return_paths
from app.simulator import explore_what_ifs, preview_what_if

SCENARIO_COUNT = 2_000
RANDOM_SEED = 42
GOLDEN_PATH = Path(__file__).parent / "golden_default_plan.json"
UPDATE_GOLDEN = os.getenv("UPDATE_GOLDEN", "0") == "1"

METRIC_KEYS = (
    "success_rate",
    "median_ending_balance",
    "p10_ending_balance",
    "mean_shortfall",
)


def make_default_plan(**overrides: Any) -> HouseholdPlan:
    """Matches DEFAULT_PLAN in web/src/app/page.tsx."""
    base: dict[str, Any] = {
        "initial_cash": 50_000.0,
        "initial_bonds": 350_000.0,
        "initial_equities": 600_000.0,
        "annual_spending": 45_000.0,
        "target_cash_share": 0.05,
        "target_equity_share": 0.60,
        "target_bond_share": 0.35,
        "horizon_years": 30,
        "success_threshold": 0.85,
        "inflation_rate": 0.025,
        "expense_ratio": 0.0015,
        "rebalance_band": 0.05,
    }
    base.update(overrides)
    return HouseholdPlan(**base)


def metrics_to_dict(metrics: Any) -> dict[str, float]:
    return {key: float(getattr(metrics, key)) for key in METRIC_KEYS}


def assert_metrics_valid(metrics: Any, context: str = "") -> None:
    vals = metrics_to_dict(metrics)
    for key, val in vals.items():
        assert math.isfinite(val), f"{context}: {key} is not finite ({val!r})"
    assert 0.0 <= vals["success_rate"] <= 1.0, f"{context}: success_rate out of [0, 1]"
    assert vals["p10_ending_balance"] >= 0.0, f"{context}: negative P10 balance"
    assert vals["median_ending_balance"] >= vals["p10_ending_balance"] - 1e-6, (
        f"{context}: P50 ({vals['median_ending_balance']}) < P10 ({vals['p10_ending_balance']})"
    )
    assert vals["mean_shortfall"] >= 0.0, f"{context}: negative mean_shortfall"


def make_constant_returns(horizon_years: int, num_scenarios: int, constant_return: float) -> Any:
    """
    Build deterministic (zero-volatility) return paths matching the exact container type
    returned by app.simulation.generate_return_paths (ndarray, PreparedReturns, or list).
    """
    sample = generate_return_paths(horizon_years, num_scenarios, RANDOM_SEED)

    if isinstance(sample, np.ndarray):
        return np.full_like(sample, constant_return, dtype=np.float64)

    if dataclasses.is_dataclass(sample) and hasattr(sample, "cash_returns"):
        return dataclasses.replace(
            sample,
            cash_returns=np.full_like(sample.cash_returns, constant_return, dtype=np.float64),
            bond_returns=np.full_like(sample.bond_returns, constant_return, dtype=np.float64),
            equity_returns=np.full_like(sample.equity_returns, constant_return, dtype=np.float64),
        )

    if isinstance(sample, list):
        return [
            [(constant_return, constant_return, constant_return) for _ in range(horizon_years)]
            for _ in range(num_scenarios)
        ]

    raise TypeError(f"Unsupported return_paths container type: {type(sample)!r}")


# ---------------------------------------------------------------------------
# 1. Determinism & Cache Integrity
# ---------------------------------------------------------------------------
def test_determinism_identical_runs() -> None:
    plan = make_default_plan()
    run_a = explore_what_ifs(plan, num_scenarios=SCENARIO_COUNT, seed=RANDOM_SEED)
    run_b = explore_what_ifs(plan, num_scenarios=SCENARIO_COUNT, seed=RANDOM_SEED)

    assert_metrics_valid(run_a.base_metrics, "base_metrics")
    assert run_a.num_scenarios == SCENARIO_COUNT
    assert run_a.top_recommendation_id == run_b.top_recommendation_id
    assert metrics_to_dict(run_a.base_metrics) == metrics_to_dict(run_b.base_metrics)
    assert len(run_a.results) == len(run_b.results) > 0

    for idx, (item_a, item_b) in enumerate(zip(run_a.results, run_b.results)):
        assert_metrics_valid(item_a.metrics, f"rank[{idx}]")
        assert item_a.option.id == item_b.option.id
        assert metrics_to_dict(item_a.metrics) == metrics_to_dict(item_b.metrics)


def test_prepared_returns_cache_is_immutable() -> None:
    prepared = get_prepared_returns(num_scenarios=SCENARIO_COUNT, horizon_years=30, seed=RANDOM_SEED)
    assert prepared.cash_returns.shape == (30, SCENARIO_COUNT)
    assert not prepared.cash_returns.flags.writeable
    assert not prepared.bond_returns.flags.writeable
    assert not prepared.equity_returns.flags.writeable

    with pytest.raises(ValueError):
        prepared.equity_returns[0, 0] = 999.0


# ---------------------------------------------------------------------------
# 2. Common Random Numbers (CRN) & Explore-vs-Preview Parity
# ---------------------------------------------------------------------------
def test_common_random_numbers_zero_delta() -> None:
    plan = make_default_plan()
    noop = WhatIfOption(
        id="noop_spend_y2",
        label="No-op spending step",
        category="spending_step",
        year=2,
        spending_delta=0.0,
    )

    preview = preview_what_if(plan, noop, num_scenarios=SCENARIO_COUNT, seed=RANDOM_SEED)
    base_vals = metrics_to_dict(preview.base_metrics)
    cand_vals = metrics_to_dict(preview.result.metrics)

    for key in METRIC_KEYS:
        assert cand_vals[key] == pytest.approx(base_vals[key], abs=1e-9, rel=1e-9), (
            f"CRN violation on {key}: baseline={base_vals[key]} vs no-op={cand_vals[key]}"
        )
        delta_val = getattr(preview.result.delta_vs_base, key, None)
        if delta_val is not None:
            assert delta_val == pytest.approx(0.0, abs=1e-9), (
                f"Non-zero delta_vs_base.{key} for no-op option: {delta_val}"
            )


def test_explore_vs_preview_exact_parity() -> None:
    plan = make_default_plan()
    explored = explore_what_ifs(plan, num_scenarios=SCENARIO_COUNT, seed=RANDOM_SEED)
    top_item = explored.results[0]

    preview = preview_what_if(
        plan, top_item.option, num_scenarios=SCENARIO_COUNT, seed=RANDOM_SEED
    )

    assert metrics_to_dict(preview.base_metrics) == pytest.approx(
        metrics_to_dict(explored.base_metrics), abs=1e-9, rel=1e-9
    )
    assert metrics_to_dict(preview.result.metrics) == pytest.approx(
        metrics_to_dict(top_item.metrics), abs=1e-9, rel=1e-9
    )


# ---------------------------------------------------------------------------
# 3. Rebalance Conservation & Zero-Volatility Accounting
# ---------------------------------------------------------------------------
def test_rebalance_conservation_zero_return_exact_dollars() -> None:
    """
    With 0% returns, 0% inflation, and 0% fees, ending balance after H years MUST equal
    initial_total - H * annual_spending regardless of rebalancing frequency or allocation shifts.
    """
    horizon = 5
    spending = 40_000.0
    expected_ending = 1_000_000.0 - horizon * spending  # $800,000.00 exact

    zero_returns = make_constant_returns(horizon_years=horizon, num_scenarios=32, constant_return=0.0)

    # Skewed starting balances (1% cash, 9% bonds, 90% equities) vs 5%/35%/60% target
    # forces immediate heavy rebalancing when rebalance_band=0.0.
    common = dict(
        initial_cash=10_000.0,
        initial_bonds=90_000.0,
        initial_equities=900_000.0,
        annual_spending=spending,
        horizon_years=horizon,
        inflation_rate=0.0,
        expense_ratio=0.0,
    )
    plan_always_rebal = make_default_plan(**common, rebalance_band=0.0)
    plan_never_rebal = make_default_plan(**common, rebalance_band=1.0)
    alloc_shift = WhatIfOption(
        id="alloc_30eq_y2",
        label="Shift to 30% equities starting year 2",
        category="allocation_step",
        year=2,
        target_equity=0.30,
    )

    m_always, m_shifted = evaluate_option_batch(plan_always_rebal, [None, alloc_shift], zero_returns)
    (m_never,) = evaluate_option_batch(plan_never_rebal, [None], zero_returns)

    for label, metrics in [
        ("always_rebalance", m_always),
        ("allocation_shift", m_shifted),
        ("never_rebalance", m_never),
    ]:
        assert metrics.success_rate == pytest.approx(1.0, abs=1e-9), f"{label} should survive"
        assert metrics.mean_shortfall == pytest.approx(0.0, abs=1e-6), f"{label} should have $0 shortfall"
        assert metrics.median_ending_balance == pytest.approx(expected_ending, abs=1e-4), (
            f"Dollar conservation broken in {label}: "
            f"expected {expected_ending}, got {metrics.median_ending_balance}"
        )
        assert metrics.p10_ending_balance == pytest.approx(expected_ending, abs=1e-4)


def test_rebalance_conservation_equal_positive_returns() -> None:
    """
    When cash, bonds, and equities earn the exact same constant return (+5%/yr)
    with zero fund fees, rebalancing or shifting allocations must neither create
    nor destroy dollars.
    """
    horizon = 10
    const_returns = make_constant_returns(horizon_years=horizon, num_scenarios=32, constant_return=0.05)

    common = dict(
        initial_cash=10_000.0,
        initial_bonds=90_000.0,
        initial_equities=900_000.0,
        annual_spending=45_000.0,
        horizon_years=horizon,
        inflation_rate=0.025,
        expense_ratio=0.0,
    )
    plan_always_rebal = make_default_plan(**common, rebalance_band=0.0)
    plan_never_rebal = make_default_plan(**common, rebalance_band=1.0)
    glide = WhatIfOption(
        id="glide_25eq_by_y6",
        label="Glide to 25% equities by year 6",
        category="glidepath",
        year=6,
        target_equity=0.25,
    )

    m_always, m_glide = evaluate_option_batch(plan_always_rebal, [None, glide], const_returns)
    (m_never,) = evaluate_option_batch(plan_never_rebal, [None], const_returns)

    assert m_always.median_ending_balance == pytest.approx(m_never.median_ending_balance, abs=1e-2)
    assert m_glide.median_ending_balance == pytest.approx(m_always.median_ending_balance, abs=1e-2)


# ---------------------------------------------------------------------------
# 4. Economic Monotonicity Invariants (Fixed Seed)
# ---------------------------------------------------------------------------
def test_monotonicity_spending_levels() -> None:
    low = explore_what_ifs(make_default_plan(annual_spending=30_000.0), SCENARIO_COUNT, RANDOM_SEED).base_metrics
    mid = explore_what_ifs(make_default_plan(annual_spending=45_000.0), SCENARIO_COUNT, RANDOM_SEED).base_metrics
    high = explore_what_ifs(make_default_plan(annual_spending=70_000.0), SCENARIO_COUNT, RANDOM_SEED).base_metrics

    assert low.success_rate >= mid.success_rate >= high.success_rate
    assert low.median_ending_balance >= mid.median_ending_balance >= high.median_ending_balance
    assert low.mean_shortfall <= mid.mean_shortfall <= high.mean_shortfall


def test_monotonicity_inflation_fees_and_capital() -> None:
    base = explore_what_ifs(make_default_plan(), SCENARIO_COUNT, RANDOM_SEED).base_metrics
    high_inf = explore_what_ifs(make_default_plan(inflation_rate=0.055), SCENARIO_COUNT, RANDOM_SEED).base_metrics
    high_fee = explore_what_ifs(make_default_plan(expense_ratio=0.012), SCENARIO_COUNT, RANDOM_SEED).base_metrics
    richer = explore_what_ifs(
        make_default_plan(
            initial_cash=100_000.0,
            initial_bonds=450_000.0,
            initial_equities=750_000.0,
        ),
        SCENARIO_COUNT,
        RANDOM_SEED,
    ).base_metrics

    assert high_inf.success_rate <= base.success_rate
    assert high_inf.mean_shortfall >= base.mean_shortfall

    assert high_fee.success_rate <= base.success_rate
    assert high_fee.median_ending_balance <= base.median_ending_balance
    assert high_fee.mean_shortfall >= base.mean_shortfall

    assert richer.success_rate >= base.success_rate
    assert richer.median_ending_balance >= base.median_ending_balance
    assert richer.mean_shortfall <= base.mean_shortfall


def test_minimal_spending_boundary() -> None:
    minimal = explore_what_ifs(
        make_default_plan(annual_spending=1.0), SCENARIO_COUNT, RANDOM_SEED
    ).base_metrics
    assert minimal.success_rate == pytest.approx(1.0, abs=1e-9)
    assert minimal.mean_shortfall == pytest.approx(0.0, abs=1e-6)


# ---------------------------------------------------------------------------
# 5. Cross-Seed Sampling Stability & Catalog Size Sanity
# ---------------------------------------------------------------------------
def test_cross_seed_sampling_stability() -> None:
    plan = make_default_plan()
    p_base = explore_what_ifs(plan, SCENARIO_COUNT, seed=42).base_metrics.success_rate

    for alt_seed in (7, 99):
        p_alt = explore_what_ifs(plan, SCENARIO_COUNT, seed=alt_seed).base_metrics.success_rate
        se_diff = math.sqrt(
            (p_base * (1.0 - p_base) + p_alt * (1.0 - p_alt)) / SCENARIO_COUNT
        )
        tolerance = max(0.02, 4.0 * se_diff)
        assert abs(p_base - p_alt) <= tolerance, (
            f"Seed {alt_seed} diverged beyond 4-sigma: {p_base:.4f} vs {p_alt:.4f} (±{tolerance:.4f})"
        )


def test_scenarios_catalog_option_counts() -> None:
    """Documents the horizon-dependent catalog size (120 at 20 yrs, 190 at 30 yrs)."""
    assert len(default_what_if_options(horizon_years=20)) == 120
    assert len(default_what_if_options(horizon_years=30)) == 190


# ---------------------------------------------------------------------------
# 6. Golden Snapshot Regression Guard
# ---------------------------------------------------------------------------
def _extract_snapshot(response: Any) -> dict[str, Any]:
    return {
        "scenario_count": response.num_scenarios,
        "seed": RANDOM_SEED,
        "option_count": len(response.results),
        "top_recommendation_id": response.top_recommendation_id,
        "base_metrics": metrics_to_dict(response.base_metrics),
        "top_10_results": [
            {
                "id": item.option.id,
                "label": item.option.label,
                "category": item.option.category,
                "metrics": metrics_to_dict(item.metrics),
            }
            for item in response.results[:10]
        ],
    }


def test_golden_snapshot() -> None:
    current = _extract_snapshot(
        explore_what_ifs(make_default_plan(), num_scenarios=SCENARIO_COUNT, seed=RANDOM_SEED)
    )

    if UPDATE_GOLDEN or not GOLDEN_PATH.exists():
        GOLDEN_PATH.write_text(json.dumps(current, indent=2, sort_keys=True) + "\n")
        if not UPDATE_GOLDEN:
            pytest.skip(
                f"Recorded initial golden snapshot at {GOLDEN_PATH}. "
                "Inspect it, commit it, and re-run pytest."
            )
        return

    expected = json.loads(GOLDEN_PATH.read_text())

    assert current["option_count"] == expected["option_count"]
    assert current["top_recommendation_id"] == expected["top_recommendation_id"]
    assert current["base_metrics"] == pytest.approx(expected["base_metrics"], abs=1e-6, rel=1e-9)

    for rank, (cur_row, exp_row) in enumerate(
            zip(current["top_10_results"], expected["top_10_results"]), start=1
    ):
        assert cur_row["id"] == exp_row["id"], f"Rank #{rank} drifted: {cur_row['id']} vs {exp_row['id']}"
        assert cur_row["metrics"] == pytest.approx(exp_row["metrics"], abs=1e-6, rel=1e-9)