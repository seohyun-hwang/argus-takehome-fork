"""Unit tests for what-if catalog generation and multi-objective ranking."""

from __future__ import annotations

from ..models import PlanMetrics, WhatIfOption, WhatIfResult
from ..simulation.catalog import generate_what_if_catalog, rank_what_if_results
from ..simulation.conftest import make_plan
from ..simulation.engine import compute_metric_delta


def _make_result(
        option: WhatIfOption,
        *,
        success_rate: float,
        median: float,
        p10: float = 100_000.0,
        meets_target: bool = True,
) -> WhatIfResult:
    metrics = PlanMetrics(
        success_rate=success_rate,
        median_ending_balance=median,
        p10_ending_balance=p10,
        mean_shortfall=0.0 if meets_target else 25_000.0,
        meets_target=meets_target,
    )
    return WhatIfResult(
        option=option,
        metrics=metrics,
        delta_vs_base=compute_metric_delta(metrics, metrics),
    )


def test_catalog_generates_unique_valid_options_across_all_categories() -> None:
    plan = make_plan(
        horizon_years=25,
        target_cash_share=0.25,
        target_bond_share=0.25,
        target_equity_share=0.50,
    )
    catalog = generate_what_if_catalog(plan)

    ids = [option.id for option in catalog]
    categories = {option.category for option in catalog}

    assert len(ids) == len(set(ids))
    assert categories == {"spending_step", "allocation_step", "glidepath"}
    assert all(0 <= option.year < plan.horizon_years for option in catalog)

    max_equity = 1.0 - plan.target_cash_share
    for option in catalog:
        if option.category in {"allocation_step", "glidepath"}:
            assert option.target_equity is not None
            assert 0.0 <= option.target_equity <= max_equity + 1e-9


def test_catalog_handles_short_horizon_without_out_of_bounds_years() -> None:
    plan = make_plan(horizon_years=4)
    catalog = generate_what_if_catalog(plan)

    assert len(catalog) > 0
    assert all(0 <= option.year < 4 for option in catalog)


def test_ranking_prefers_target_meeting_options_over_higher_wealth_failures() -> None:
    passing = _make_result(
        WhatIfOption(id="pass", label="Pass", category="allocation_step", year=2, target_equity=0.4),
        success_rate=0.86,
        median=400_000.0,
        meets_target=True,
    )
    failing = _make_result(
        WhatIfOption(id="fail", label="Fail", category="allocation_step", year=2, target_equity=0.8),
        success_rate=0.84,
        median=2_000_000.0,
        meets_target=False,
    )

    ranked = rank_what_if_results([failing, passing])
    assert [item.option.id for item in ranked] == ["pass", "fail"]


def test_ranking_preserves_spending_then_breaks_ties_by_median_success_and_id() -> None:
    deep_cut = _make_result(
        WhatIfOption(id="cut_10k", label="Cut 10k", category="spending_step", year=1, spending_delta=-10_000.0),
        success_rate=0.98,
        median=1_500_000.0,
        meets_target=True,
    )
    small_cut = _make_result(
        WhatIfOption(id="cut_2k", label="Cut 2k", category="spending_step", year=1, spending_delta=-2_000.0),
        success_rate=0.92,
        median=900_000.0,
        meets_target=True,
    )
    high_median = _make_result(
        WhatIfOption(id="z_high_med", label="Alloc High Med", category="allocation_step", year=1, target_equity=0.6),
        success_rate=0.89,
        median=850_000.0,
        meets_target=True,
    )
    tied_med_high_sr = _make_result(
        WhatIfOption(id="z_high_sr", label="Alloc High SR", category="allocation_step", year=1, target_equity=0.5),
        success_rate=0.94,
        median=800_000.0,
        meets_target=True,
    )
    tied_med_low_sr_b = _make_result(
        WhatIfOption(id="b_low_sr", label="Alloc Low SR B", category="allocation_step", year=1, target_equity=0.45),
        success_rate=0.90,
        median=800_000.0,
        meets_target=True,
    )
    tied_med_low_sr_a = _make_result(
        WhatIfOption(id="a_low_sr", label="Alloc Low SR A", category="allocation_step", year=1, target_equity=0.45),
        success_rate=0.90,
        median=800_000.0,
        meets_target=True,
    )
    spend_increase = _make_result(
        WhatIfOption(id="spend_up", label="Spend +5k", category="spending_step", year=1, spending_delta=5_000.0),
        success_rate=0.88,
        median=700_000.0,
        meets_target=True,
    )

    ranked = rank_what_if_results(
        [
            deep_cut,
            tied_med_low_sr_b,
            small_cut,
            spend_increase,
            tied_med_high_sr,
            tied_med_low_sr_a,
            high_median,
        ]
    )
    assert [item.option.id for item in ranked] == [
        "spend_up",
        "z_high_med",
        "z_high_sr",
        "a_low_sr",
        "b_low_sr",
        "cut_2k",
        "cut_10k",
    ]


def test_ranking_orders_failing_options_by_spending_median_then_survival() -> None:
    spend_cut_high_med = _make_result(
        WhatIfOption(id="fail_cut", label="Fail Cut", category="spending_step", year=1, spending_delta=-3_000.0),
        success_rate=0.84,
        median=1_500_000.0,
        meets_target=False,
    )
    neutral_high_med = _make_result(
        WhatIfOption(id="fail_high_med", label="Fail High Med", category="allocation_step", year=1, target_equity=0.7),
        success_rate=0.60,
        median=1_200_000.0,
        meets_target=False,
    )
    neutral_same_med_high_sr = _make_result(
        WhatIfOption(id="z_fail_high_sr", label="Fail High SR", category="allocation_step", year=1, target_equity=0.4),
        success_rate=0.78,
        median=700_000.0,
        meets_target=False,
    )
    neutral_same_med_low_sr = _make_result(
        WhatIfOption(id="a_fail_low_sr", label="Fail Low SR", category="allocation_step", year=1, target_equity=0.5),
        success_rate=0.65,
        median=700_000.0,
        meets_target=False,
    )

    ranked = rank_what_if_results(
        [
            spend_cut_high_med,
            neutral_same_med_low_sr,
            neutral_same_med_high_sr,
            neutral_high_med,
        ]
    )
    assert [item.option.id for item in ranked] == [
        "fail_high_med",
        "z_fail_high_sr",
        "a_fail_low_sr",
        "fail_cut",
    ]