"""Unit tests for spending and target allocation schedule math."""

from __future__ import annotations

import numpy as np
import pytest

from ..models import WhatIfOption
from ..simulation.schedules import build_batch_schedules, build_option_schedule
from ..simulation.conftest import make_plan


def test_baseline_schedule_remains_constant_and_sums_to_one() -> None:
    plan = make_plan(horizon_years=6, annual_spending=40_000.0)

    spending, cash, bonds, equities = build_option_schedule(plan, None)

    np.testing.assert_allclose(spending, np.full(6, 40_000.0))
    np.testing.assert_allclose(cash, np.full(6, 0.10))
    np.testing.assert_allclose(bonds, np.full(6, 0.30))
    np.testing.assert_allclose(equities, np.full(6, 0.60))
    np.testing.assert_allclose(cash + bonds + equities, np.ones(6))


def test_spending_step_applies_from_effective_year_and_floors_at_zero() -> None:
    plan = make_plan(horizon_years=5, annual_spending=30_000.0)
    cut_option = WhatIfOption(
        id="spend_cut",
        label="Cut $40k from year 2",
        category="spending_step",
        year=2,
        spending_delta=-40_000.0,
    )

    spending, _, _, _ = build_option_schedule(plan, cut_option)

    np.testing.assert_allclose(spending, [30_000.0, 30_000.0, 0.0, 0.0, 0.0])


def test_allocation_step_respects_cash_floor_and_adjusts_bonds() -> None:
    plan = make_plan(
        horizon_years=5,
        target_cash_share=0.20,
        target_bond_share=0.30,
        target_equity_share=0.50,
    )
    shift = WhatIfOption(
        id="alloc_95",
        label="Shift to 95% equities in year 3",
        category="allocation_step",
        year=3,
        target_equity=0.95,
    )

    _, cash, bonds, equities = build_option_schedule(plan, shift)

    # Cash stays at 20%, so equities cap at 80% and bonds become 0% from year 3 onward.
    np.testing.assert_allclose(cash, [0.20, 0.20, 0.20, 0.20, 0.20])
    np.testing.assert_allclose(equities, [0.50, 0.50, 0.50, 0.80, 0.80])
    np.testing.assert_allclose(bonds, [0.30, 0.30, 0.30, 0.00, 0.00])


def test_glidepath_interpolates_linearly_then_holds_flat() -> None:
    plan = make_plan(
        horizon_years=6,
        target_cash_share=0.10,
        target_bond_share=0.30,
        target_equity_share=0.60,
    )
    glide = WhatIfOption(
        id="glide_20_y4",
        label="Glide to 20% equities by year 4",
        category="glidepath",
        year=4,
        target_equity=0.20,
    )

    _, cash, bonds, equities = build_option_schedule(plan, glide)

    np.testing.assert_allclose(equities, [0.60, 0.50, 0.40, 0.30, 0.20, 0.20])
    np.testing.assert_allclose(bonds, [0.30, 0.40, 0.50, 0.60, 0.70, 0.70])
    np.testing.assert_allclose(cash + bonds + equities, np.ones(6))


def test_glidepath_year_zero_jumps_immediately() -> None:
    plan = make_plan(horizon_years=3, target_cash_share=0.10, target_equity_share=0.60)
    glide = WhatIfOption(
        id="glide_30_y0",
        label="Immediate glide to 30%",
        category="glidepath",
        year=0,
        target_equity=0.30,
    )

    _, _, _, equities = build_option_schedule(plan, glide)
    np.testing.assert_allclose(equities, [0.30, 0.30, 0.30])


def test_batch_schedules_applies_compounding_inflation() -> None:
    plan = make_plan(horizon_years=4, annual_spending=10_000.0, inflation_rate=0.10)
    raise_spend = WhatIfOption(
        id="spend_plus_5k",
        label="+$5k from year 2",
        category="spending_step",
        year=2,
        spending_delta=5_000.0,
    )

    batch = build_batch_schedules(plan, [None, raise_spend])

    assert batch.nominal_spending.shape == (2, 4)
    np.testing.assert_allclose(batch.nominal_spending[0], [10_000.0, 11_000.0, 12_100.0, 13_310.0])
    assert batch.nominal_spending[1, 2] == pytest.approx(15_000.0 * 1.10**2)
    assert batch.nominal_spending[1, 3] == pytest.approx(15_000.0 * 1.10**3)