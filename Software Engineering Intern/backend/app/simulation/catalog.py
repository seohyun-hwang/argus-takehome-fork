"""What-if option catalog generation and multi-objective ranking."""

from __future__ import annotations

from ..models import HouseholdPlan, WhatIfOption, WhatIfResult


def _sample_years(horizon_years: int, count: int = 5, start_min: int = 0) -> list[int]:
    """Pick evenly spaced distinct years within [start_min, horizon_years - 1]."""
    max_year = max(start_min, horizon_years - 1)
    if max_year <= start_min:
        return [start_min]
    step = max(1, (max_year - start_min) // max(1, count - 1))
    years = list(range(start_min, max_year + 1, step))[:count]
    return sorted(set(years))


def _format_signed_k(delta: float) -> str:
    sign = "+" if delta > 0 else "-"
    abs_val = abs(delta)
    if abs_val >= 1_000 and abs_val % 1_000 == 0:
        return f"{sign}${int(abs_val // 1_000)}k"
    return f"{sign}${int(abs_val):,}"


def generate_what_if_catalog(plan: HouseholdPlan) -> list[WhatIfOption]:
    """Generate ~120 candidate adjustments across spending, allocation, and glidepaths."""
    options: list[WhatIfOption] = []
    max_equity = max(0.0, 1.0 - plan.target_cash_share)

    # 1. Spending steps (10 deltas x up to 5 start years = 50 options)
    spending_deltas = [-20_000, -15_000, -12_000, -9_000, -6_000, -4_000, -2_000, 2_000, 5_000, 10_000]
    step_years = _sample_years(plan.horizon_years, count=5, start_min=0)
    for delta in spending_deltas:
        for year in step_years:
            options.append(
                WhatIfOption(
                    id=f"spend_{delta}_y{year}",
                    label=f"Spending {_format_signed_k(delta)}/yr from year {year}",
                    category="spending_step",
                    year=year,
                    spending_delta=float(delta),
                )
            )

    # 2. One-time allocation shifts (7 equity targets x up to 5 years = 35 options)
    equity_targets = [round(min(eq, max_equity), 2) for eq in (0.20, 0.30, 0.40, 0.50, 0.60, 0.70, 0.80)]
    unique_targets = list(dict.fromkeys(equity_targets))
    for target_eq in unique_targets:
        pct = int(round(target_eq * 100))
        for year in step_years:
            options.append(
                WhatIfOption(
                    id=f"alloc_{pct}_y{year}",
                    label=f"Shift to {pct}% equities in year {year}",
                    category="allocation_step",
                    year=year,
                    target_equity=target_eq,
                )
            )

    # 3. Linear equity glidepaths (7 ending targets x up to 5 arrival years = 35 options)
    glide_years = _sample_years(plan.horizon_years, count=5, start_min=min(3, max(1, plan.horizon_years - 1)))
    for target_eq in unique_targets:
        pct = int(round(target_eq * 100))
        for year in glide_years:
            options.append(
                WhatIfOption(
                    id=f"glide_{pct}_y{year}",
                    label=f"Glide to {pct}% equities by year {year}",
                    category="glidepath",
                    year=year,
                    target_equity=target_eq,
                )
            )

    return options


def rank_what_if_results(results: list[WhatIfResult]) -> list[WhatIfResult]:
    """Rank options: target-meeting first, preserving spending, then maximizing wealth & safety."""

    def sort_key(item: WhatIfResult) -> tuple[int, float, float, float, float]:
        metrics = item.metrics
        spending_cut_penalty = (
            abs(min(0.0, float(item.option.spending_delta or 0.0)))
            if item.option.category == "spending_step"
            else 0.0
        )
        return (
            0 if metrics.meets_target else 1,
            -metrics.success_rate if not metrics.meets_target else 0.0,
            spending_cut_penalty,
            -metrics.median_ending_balance,
            -metrics.p10_ending_balance,
        )

    return sorted(results, key=sort_key)