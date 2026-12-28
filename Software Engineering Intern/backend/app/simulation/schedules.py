"""Annual spending and target allocation schedule builders."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Sequence
import numpy as np

from ..models import HouseholdPlan, WhatIfOption


@dataclass(frozen=True)
class BatchSchedules:
    """Vectorized schedules with shape (batch_size, horizon_years)."""

    nominal_spending: np.ndarray
    target_cash: np.ndarray
    target_bonds: np.ndarray
    target_equities: np.ndarray


def build_option_schedule(
        plan: HouseholdPlan,
        option: WhatIfOption | None,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Build single-option real spending and target asset weight vectors of length horizon_years."""
    horizon = plan.horizon_years
    years = np.arange(horizon, dtype=np.float64)

    real_spending = np.full(horizon, plan.annual_spending, dtype=np.float64)
    cash_share = np.full(horizon, plan.target_cash_share, dtype=np.float64)
    equity_share = np.full(horizon, plan.target_equity_share, dtype=np.float64)

    if option is not None:
        max_equity = max(0.0, 1.0 - plan.target_cash_share)
        if option.category == "spending_step":
            delta = float(option.spending_delta or 0.0)
            active_mask = years >= option.year
            real_spending[active_mask] = np.maximum(0.0, plan.annual_spending + delta)
        elif option.category == "allocation_step":
            target_eq = min(float(option.target_equity or 0.0), max_equity)
            equity_share[years >= option.year] = max(0.0, target_eq)
        elif option.category == "glidepath":
            end_eq = min(max(0.0, float(option.target_equity or 0.0)), max_equity)
            if option.year <= 0:
                progress = np.ones(horizon, dtype=np.float64)
            else:
                progress = np.clip(years / float(option.year), 0.0, 1.0)
            equity_share = plan.target_equity_share + progress * (end_eq - plan.target_equity_share)

    bond_share = np.clip(1.0 - cash_share - equity_share, 0.0, 1.0)
    return real_spending, cash_share, bond_share, equity_share


def build_batch_schedules(
        plan: HouseholdPlan,
        options: Sequence[WhatIfOption | None],
) -> BatchSchedules:
    """Stack schedules for a batch of options and apply annual inflation to spending."""
    inflation_factors = (1.0 + plan.inflation_rate) ** np.arange(plan.horizon_years, dtype=np.float64)

    real_rows, cash_rows, bond_rows, equity_rows = [], [], [], []
    for option in options:
        spending, cash, bonds, equities = build_option_schedule(plan, option)
        real_rows.append(spending)
        cash_rows.append(cash)
        bond_rows.append(bonds)
        equity_rows.append(equities)

    nominal_spending = np.vstack(real_rows) * inflation_factors[np.newaxis, :]
    return BatchSchedules(
        nominal_spending=nominal_spending,
        target_cash=np.vstack(cash_rows),
        target_bonds=np.vstack(bond_rows),
        target_equities=np.vstack(equity_rows),
    )