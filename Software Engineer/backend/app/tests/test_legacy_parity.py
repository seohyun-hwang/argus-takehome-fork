"""Parity tests proving the vectorized simulation matches app.starter_code."""

from __future__ import annotations

from typing import Any

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.explorer import compare_what_if, explore_what_ifs, preview_what_if
from app.main import app
from app.models import ComparisonDelta, HouseholdPlan, PlanMetrics, WhatIfOption
from app.scenarios import (
    default_plan,
    default_what_if_options,
    generate_return_paths,
    get_prepared_returns,
)
from app.simulation.engine import SHORTFALL_EPSILON, simulate_batch
from app.simulation.schedules import build_batch_schedules, build_option_schedule
from app.simulator import evaluate_plan, normalize_return_paths
from app.starter_code.legacy_explorer import (
    compare_what_if as legacy_compare_what_if,
    explore_what_ifs as legacy_explore_what_ifs,
    preview_what_if as legacy_preview_what_if,
    rank_results as legacy_rank_results,
)
from app.starter_code.legacy_models import (
    ComparisonDelta as LegacyComparisonDelta,
    HouseholdPlan as LegacyHouseholdPlan,
    WhatIfOption as LegacyWhatIfOption,
    WhatIfResult as LegacyWhatIfResult,
)
from app.starter_code.legacy_scenarios import (
    default_what_if_options as legacy_default_what_if_options,
    generate_return_paths as legacy_generate_return_paths,
)
from app.starter_code.legacy_simulator import (
    build_schedule as legacy_build_schedule,
    evaluate_plan as legacy_evaluate_plan,
    simulate_path as legacy_simulate_path,
)


def _to_legacy_plan(plan: HouseholdPlan) -> LegacyHouseholdPlan:
    return LegacyHouseholdPlan.model_validate(plan.model_dump())


def _to_legacy_option(option: WhatIfOption) -> LegacyWhatIfOption:
    return LegacyWhatIfOption.model_validate(option.model_dump())


# ---------------------------------------------------------------------------
# Assertion helpers
# ---------------------------------------------------------------------------


def assert_metrics_close(actual: PlanMetrics, expected: Any, label: str = "") -> None:
    prefix = f"[{label}] " if label else ""
    assert actual.meets_target == expected.meets_target, f"{prefix}meets_target mismatch"
    assert actual.success_rate == pytest.approx(expected.success_rate, rel=1e-9, abs=1e-12), (
        f"{prefix}success_rate mismatch"
    )
    assert actual.median_ending_balance == pytest.approx(
        expected.median_ending_balance, rel=1e-9, abs=1e-5
    ), f"{prefix}median_ending_balance mismatch"
    assert actual.p10_ending_balance == pytest.approx(
        expected.p10_ending_balance, rel=1e-9, abs=1e-5
    ), f"{prefix}p10_ending_balance mismatch"
    assert actual.mean_shortfall == pytest.approx(
        expected.mean_shortfall, rel=1e-9, abs=1e-5
    ), f"{prefix}mean_shortfall mismatch"


def assert_delta_close(actual: ComparisonDelta, expected: Any, label: str = "") -> None:
    prefix = f"[{label}] " if label else ""
    assert actual.success_rate == pytest.approx(expected.success_rate, rel=1e-9, abs=1e-12), (
        f"{prefix}delta success_rate mismatch"
    )
    assert actual.median_ending_balance == pytest.approx(
        expected.median_ending_balance, rel=1e-9, abs=1e-5
    ), f"{prefix}delta median_ending_balance mismatch"
    assert actual.p10_ending_balance == pytest.approx(
        expected.p10_ending_balance, rel=1e-9, abs=1e-5
    ), f"{prefix}delta p10_ending_balance mismatch"
    assert actual.mean_shortfall == pytest.approx(
        expected.mean_shortfall, rel=1e-9, abs=1e-5
    ), f"{prefix}delta mean_shortfall mismatch"


# ---------------------------------------------------------------------------
# Parity test cases
# ---------------------------------------------------------------------------


def test_starter_code_isolation() -> None:
    """Guard against tautological tests by verifying starter explorer calls starter simulator."""
    assert legacy_evaluate_plan is not evaluate_plan
    assert legacy_compare_what_if.__globals__["evaluate_plan"] is legacy_evaluate_plan
    assert legacy_compare_what_if is not compare_what_if
    assert legacy_explore_what_ifs is not explore_what_ifs
    assert legacy_preview_what_if is not preview_what_if


@pytest.mark.parametrize("horizon_years", [2, 5, 20, 30])
def test_default_catalog_matches_legacy(horizon_years: int) -> None:
    actual = [opt.model_dump() for opt in default_what_if_options(horizon_years)]
    expected = [opt.model_dump() for opt in legacy_default_what_if_options(horizon_years)]
    assert actual == expected


def test_return_path_generation_matches_legacy() -> None:
    legacy_paths = legacy_generate_return_paths(num_scenarios=50, horizon_years=20, seed=42)
    new_paths = generate_return_paths(num_scenarios=50, horizon_years=20, seed=42)
    prepared = get_prepared_returns(num_scenarios=50, horizon_years=20, seed=42)

    expected_arr = np.asarray(legacy_paths, dtype=np.float64)
    actual_arr = np.asarray(new_paths, dtype=np.float64)
    np.testing.assert_allclose(actual_arr, expected_arr, rtol=1e-12, atol=1e-15)

    prepared_arr = np.stack(
        (prepared.cash_returns.T, prepared.bond_returns.T, prepared.equity_returns.T),
        axis=-1,
    )
    np.testing.assert_allclose(prepared_arr, expected_arr, rtol=1e-12, atol=1e-15)


def test_schedule_and_path_simulation_match_legacy_per_scenario() -> None:
    plan = default_plan()
    option = WhatIfOption(
        id="glide_30_y10",
        label="Glide to 30% equities by year 10",
        category="glidepath",
        year=10,
        target_equity=0.30,
    )
    paths = legacy_generate_return_paths(num_scenarios=40, horizon_years=plan.horizon_years, seed=11)

    legacy_rules = legacy_build_schedule(_to_legacy_plan(plan), _to_legacy_option(option))
    spending, cash_share, bond_share, equity_share = build_option_schedule(plan, option)

    np.testing.assert_allclose(spending, [r.real_spending for r in legacy_rules])
    np.testing.assert_allclose(cash_share, [r.target_cash for r in legacy_rules])
    np.testing.assert_allclose(bond_share, [r.target_bond for r in legacy_rules])
    np.testing.assert_allclose(equity_share, [r.target_equity for r in legacy_rules])

    schedules = build_batch_schedules(plan, [option])
    path_array = normalize_return_paths(paths, plan.horizon_years)
    vec_endings, vec_shortfalls = simulate_batch(plan, schedules, path_array)

    legacy_plan = _to_legacy_plan(plan)
    for idx, path in enumerate(paths):
        exp_end, exp_shortfall, exp_survived = legacy_simulate_path(legacy_plan, legacy_rules, path)
        assert vec_endings[0, idx] == pytest.approx(exp_end, rel=1e-9, abs=1e-5)
        assert vec_shortfalls[0, idx] == pytest.approx(exp_shortfall, rel=1e-9, abs=1e-5)
        assert bool(vec_shortfalls[0, idx] <= SHORTFALL_EPSILON) is exp_survived


@pytest.mark.parametrize(
    ("plan_name", "plan_overrides"),
    [
        ("default_plan", {}),
        (
                "high_spending_depletion",
                {
                    "initial_cash": 60_000.0,
                    "initial_bonds": 240_000.0,
                    "initial_equities": 300_000.0,
                    "annual_spending": 75_000.0,
                    "horizon_years": 15,
                },
        ),
        (
                "always_rebalance_zero_band",
                {"rebalance_band": 0.0, "expense_ratio": 0.015, "horizon_years": 12},
        ),
        (
                "wide_rebalance_band",
                {"rebalance_band": 0.50, "inflation_rate": 0.04, "horizon_years": 15},
        ),
    ],
)
def test_evaluate_plan_matches_legacy_across_plan_regimes(
        plan_name: str,
        plan_overrides: dict[str, object],
) -> None:
    plan = default_plan().model_copy(update=plan_overrides)
    paths = legacy_generate_return_paths(num_scenarios=150, horizon_years=plan.horizon_years, seed=123)

    expected = legacy_evaluate_plan(_to_legacy_plan(plan), paths)
    actual = evaluate_plan(plan, paths)
    assert_metrics_close(actual, expected, label=plan_name)


@pytest.mark.parametrize(
    "option",
    [
        WhatIfOption(
            id="spend_cut_y0",
            label="Cut $10k from year 0",
            category="spending_step",
            year=0,
            spending_delta=-10_000.0,
        ),
        WhatIfOption(
            id="spend_boost_y6",
            label="Boost $12k from year 6",
            category="spending_step",
            year=6,
            spending_delta=12_000.0,
        ),
        WhatIfOption(
            id="alloc_35_y4",
            label="Shift to 35% equities in year 4",
            category="allocation_step",
            year=4,
            target_equity=0.35,
        ),
        WhatIfOption(
            id="alloc_cap_y2",
            label="Shift to 98% equities (capped by cash share)",
            category="allocation_step",
            year=2,
            target_equity=0.98,
        ),
        WhatIfOption(
            id="glide_25_y10",
            label="Glide to 25% equities by year 10",
            category="glidepath",
            year=10,
            target_equity=0.25,
        ),
        WhatIfOption(
            id="glide_40_y0",
            label="Immediate glidepath to 40% equities at year 0",
            category="glidepath",
            year=0,
            target_equity=0.40,
        ),
    ],
    ids=lambda opt: opt.id,
)
def test_compare_what_if_matches_legacy_for_all_categories(option: WhatIfOption) -> None:
    plan = default_plan()
    paths = legacy_generate_return_paths(num_scenarios=150, horizon_years=plan.horizon_years, seed=77)

    expected_base, expected_result = legacy_compare_what_if(
        _to_legacy_plan(plan), _to_legacy_option(option), paths
    )
    actual_base, actual_result = compare_what_if(plan, option, paths)

    assert_metrics_close(actual_base, expected_base, label=f"{option.id}:base")
    assert_metrics_close(actual_result.metrics, expected_result.metrics, label=f"{option.id}:metrics")
    assert_delta_close(
        actual_result.delta_vs_base, expected_result.delta_vs_base, label=f"{option.id}:delta"
    )


def test_explore_what_ifs_and_ranking_match_legacy() -> None:
    plan = default_plan()
    legacy_options = legacy_default_what_if_options(plan.horizon_years)
    new_options = [WhatIfOption.model_validate(opt.model_dump()) for opt in legacy_options]
    paths = legacy_generate_return_paths(num_scenarios=100, horizon_years=plan.horizon_years, seed=42)

    expected_response = legacy_explore_what_ifs(_to_legacy_plan(plan), legacy_options, paths)
    actual_response = explore_what_ifs(plan, new_options, paths)

    assert actual_response.num_scenarios == expected_response.num_scenarios
    assert_metrics_close(actual_response.base_metrics, expected_response.base_metrics, label="explore:base")
    assert actual_response.top_recommendation_id == expected_response.top_recommendation_id
    assert [r.option.id for r in actual_response.results] == [
        r.option.id for r in expected_response.results
    ]

    for actual_item, expected_item in zip(actual_response.results, expected_response.results):
        assert_metrics_close(actual_item.metrics, expected_item.metrics, label=actual_item.option.id)
        assert_delta_close(
            actual_item.delta_vs_base, expected_item.delta_vs_base, label=actual_item.option.id
        )


def test_preview_what_if_matches_legacy() -> None:
    plan = default_plan()
    legacy_option = legacy_default_what_if_options(plan.horizon_years)[0]
    new_option = WhatIfOption.model_validate(legacy_option.model_dump())
    paths = legacy_generate_return_paths(num_scenarios=100, horizon_years=plan.horizon_years, seed=42)

    expected_response = legacy_preview_what_if(_to_legacy_plan(plan), legacy_option, paths)
    actual_response = preview_what_if(plan, new_option, paths)

    assert actual_response.num_scenarios == expected_response.num_scenarios
    assert_metrics_close(actual_response.base_metrics, expected_response.base_metrics, label="preview:base")
    assert_metrics_close(
        actual_response.result.metrics, expected_response.result.metrics, label="preview:metrics"
    )
    assert_delta_close(
        actual_response.result.delta_vs_base,
        expected_response.result.delta_vs_base,
        label="preview:delta",
    )


def test_api_endpoints_match_legacy_outputs() -> None:
    client = TestClient(app)
    plan = default_plan()
    legacy_options = legacy_default_what_if_options(plan.horizon_years)
    sample_legacy_options = [legacy_options[0], legacy_options[54], legacy_options[-1]]
    paths = legacy_generate_return_paths(num_scenarios=80, horizon_years=plan.horizon_years, seed=99)

    expected_explore = legacy_explore_what_ifs(_to_legacy_plan(plan), sample_legacy_options, paths)
    explore_resp = client.post(
        "/api/explore",
        json={
            "plan": plan.model_dump(),
            "options": [opt.model_dump() for opt in sample_legacy_options],
            "num_scenarios": 80,
            "seed": 99,
        },
    )
    assert explore_resp.status_code == 200
    body = explore_resp.json()

    assert_metrics_close(
        PlanMetrics(**body["base_metrics"]), expected_explore.base_metrics, label="api/explore:base"
    )
    assert body["top_recommendation_id"] == expected_explore.top_recommendation_id
    assert [r["option"]["id"] for r in body["results"]] == [
        r.option.id for r in expected_explore.results
    ]
    for actual_json, expected_item in zip(body["results"], expected_explore.results):
        assert_metrics_close(
            PlanMetrics(**actual_json["metrics"]),
            expected_item.metrics,
            label=f"api:{expected_item.option.id}",
        )

    expected_preview = legacy_preview_what_if(
        _to_legacy_plan(plan), sample_legacy_options[0], paths
    )
    preview_resp = client.post(
        "/api/preview",
        json={
            "plan": plan.model_dump(),
            "option": sample_legacy_options[0].model_dump(),
            "num_scenarios": 80,
            "seed": 99,
        },
    )
    assert preview_resp.status_code == 200
    prev_body = preview_resp.json()
    assert_metrics_close(
        PlanMetrics(**prev_body["base_metrics"]),
        expected_preview.base_metrics,
        label="api/preview:base",
    )
    assert_metrics_close(
        PlanMetrics(**prev_body["result"]["metrics"]),
        expected_preview.result.metrics,
        label="api/preview:metrics",
    )

@pytest.mark.parametrize(
    ("plan_overrides", "seed"),
    [
        ({}, 42),
        (
                {
                    "initial_cash": 90_000.0,
                    "initial_bonds": 410_000.0,
                    "initial_equities": 700_000.0,
                    "annual_spending": 78_000.0,
                    "inflation_rate": 0.03,
                    "target_cash_share": 0.10,
                    "target_bond_share": 0.30,
                    "target_equity_share": 0.60,
                    "rebalance_band": 0.03,
                    "expense_ratio": 0.002,
                    "horizon_years": 20,
                    "success_threshold": 0.85,
                },
                99,
        ),
    ],
    ids=["default_plan", "modified_plan"],
)
def test_full_2000_scenario_120_option_parity(
        plan_overrides: dict[str, object],
        seed: int,
) -> None:
    """Verify full 2,000-scenario x 120-option parity via POST /api/explore (options omitted)."""
    num_scenarios = 2000
    plan = default_plan().model_copy(update=plan_overrides)
    legacy_plan = _to_legacy_plan(plan)
    legacy_options = legacy_default_what_if_options(plan.horizon_years)
    assert len(legacy_options) == 120

    paths = legacy_generate_return_paths(
        num_scenarios=num_scenarios,
        horizon_years=plan.horizon_years,
        seed=seed,
    )

    # Evaluate the legacy baseline once instead of calling legacy_explore_what_ifs
    # (which re-evaluates baseline 120 times), halving reference runtime per case.
    expected_base = legacy_evaluate_plan(legacy_plan, paths)
    expected_results: list[LegacyWhatIfResult] = []
    for legacy_option in legacy_options:
        candidate = legacy_evaluate_plan(legacy_plan, paths, option=legacy_option)
        expected_results.append(
            LegacyWhatIfResult(
                option=legacy_option,
                metrics=candidate,
                delta_vs_base=LegacyComparisonDelta(
                    success_rate=candidate.success_rate - expected_base.success_rate,
                    median_ending_balance=(
                            candidate.median_ending_balance - expected_base.median_ending_balance
                    ),
                    p10_ending_balance=(
                            candidate.p10_ending_balance - expected_base.p10_ending_balance
                    ),
                    mean_shortfall=candidate.mean_shortfall - expected_base.mean_shortfall,
                ),
            )
        )
    expected_ranked = legacy_rank_results(expected_results)
    expected_top_id = expected_ranked[0].option.id

    client = TestClient(app)
    response = client.post(
        "/api/explore",
        json={"plan": plan.model_dump(), "num_scenarios": num_scenarios, "seed": seed},
    )
    assert response.status_code == 200
    body = response.json()

    assert body["num_scenarios"] == num_scenarios
    assert len(body["results"]) == 120
    assert_metrics_close(
        PlanMetrics(**body["base_metrics"]), expected_base, label="full_2000:base"
    )
    assert body["top_recommendation_id"] == expected_top_id
    assert [item["option"]["id"] for item in body["results"]] == [
        item.option.id for item in expected_ranked
    ]

    for actual_item, expected_item in zip(body["results"], expected_ranked):
        opt_id = expected_item.option.id
        assert_metrics_close(
            PlanMetrics(**actual_item["metrics"]),
            expected_item.metrics,
            label=f"full_2000:{opt_id}:metrics",
        )
        assert_delta_close(
            ComparisonDelta(**actual_item["delta_vs_base"]),
            expected_item.delta_vs_base,
            label=f"full_2000:{opt_id}:delta",
        )