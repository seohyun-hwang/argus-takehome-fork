"""Shared plan builders for simulation unit tests."""

from __future__ import annotations

import pytest

from ..models import HouseholdPlan


def make_plan(**overrides: object) -> HouseholdPlan:
    """Create a synthetic HouseholdPlan for unit tests, bypassing API range bounds."""
    merged: dict[str, object] = HouseholdPlan().model_dump()
    merged.update(
        {
            "initial_cash": 100_000.0,
            "initial_bonds": 300_000.0,
            "initial_equities": 600_000.0,
            "annual_spending": 50_000.0,
            "inflation_rate": 0.025,
            "target_cash_share": 0.10,
            "target_bond_share": 0.30,
            "target_equity_share": 0.60,
            "rebalance_band": 0.05,
            "expense_ratio": 0.001,
            "horizon_years": 25,
            "success_threshold": 0.85,
        }
    )
    merged.update(overrides)
    return HouseholdPlan.model_construct(**merged)


@pytest.fixture
def baseline_plan() -> HouseholdPlan:
    return make_plan()