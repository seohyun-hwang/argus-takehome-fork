"""Public simulator entry points delegating to backend.app.simulation sub-modules."""

from __future__ import annotations

import time

import numpy as np

from .models import (
    ExploreResponse,
    HouseholdPlan,
    PlanMetrics,
    PreviewResponse,
    WhatIfOption,
    WhatIfResult,
)
from .scenarios import (
    PreparedReturns,
    ReturnPathsInput,
    default_what_if_options,
    get_prepared_returns,
)
from .simulation import (
    compute_metric_delta,
    evaluate_option_batch,
    generate_what_if_catalog,
    rank_what_if_results,
)

__all__ = [
    "evaluate_plan",
    "explore_what_ifs",
    "generate_what_if_catalog",
    "normalize_return_paths",
    "preview_what_if",
    "rank_what_if_results",
]


def normalize_return_paths(
        return_paths: ReturnPathsInput,
        horizon_years: int,
) -> np.ndarray:
    """Convert PreparedReturns, 3D ndarray, or list[ReturnPath] to (horizon_years, num_scenarios, 3)."""
    if isinstance(return_paths, PreparedReturns):
        if return_paths.horizon_years != horizon_years:
            raise ValueError(
                f"PreparedReturns horizon_years={return_paths.horizon_years} "
                f"does not match plan horizon_years={horizon_years}"
            )
        if return_paths.return_matrix is not None:
            return return_paths.return_matrix
        return np.stack(
            (
                return_paths.cash_returns,
                return_paths.bond_returns,
                return_paths.equity_returns,
            ),
            axis=-1,
        )

    if isinstance(return_paths, np.ndarray):
        arr = np.asarray(return_paths, dtype=np.float64)
        if arr.ndim != 3 or arr.shape[2] != 3:
            raise ValueError(
                f"Expected return array with 3 dimensions and last axis 3, got {arr.shape}"
            )
        if arr.shape[0] == horizon_years:
            return np.ascontiguousarray(arr)
        if arr.shape[1] == horizon_years:
            return np.ascontiguousarray(arr.transpose(1, 0, 2))
        raise ValueError(
            f"Return array shape {arr.shape} does not match horizon_years={horizon_years}"
        )

    if not return_paths:
        raise ValueError("return_paths must not be empty")
    arr = np.asarray(return_paths, dtype=np.float64)
    if arr.ndim != 3 or arr.shape[2] != 3:
        raise ValueError(
            f"Expected return paths of shape (scenarios, years, 3), got {arr.shape}"
        )
    if arr.shape[1] != horizon_years:
        raise ValueError(
            f"Return paths have {arr.shape[1]} years, expected horizon_years={horizon_years}"
        )
    return np.ascontiguousarray(arr.transpose(1, 0, 2))


def evaluate_plan(
        plan: HouseholdPlan,
        return_paths: ReturnPathsInput,
        option: WhatIfOption | None = None,
) -> PlanMetrics:
    """Evaluate a baseline plan (or a single what-if option) on supplied return paths."""
    path_array = normalize_return_paths(return_paths, plan.horizon_years)
    return evaluate_option_batch(plan, [option], path_array)[0]


def explore_what_ifs(
        plan: HouseholdPlan,
        num_scenarios: int = 2000,
        seed: int = 42,
) -> ExploreResponse:
    """Evaluate baseline + default what-if catalog on shared legacy Monte Carlo return paths."""
    started = time.perf_counter()

    prepared = get_prepared_returns(
        num_scenarios=num_scenarios,
        horizon_years=plan.horizon_years,
        seed=seed,
    )
    return_paths = normalize_return_paths(prepared, plan.horizon_years)
    catalog = default_what_if_options(plan.horizon_years)

    all_metrics = evaluate_option_batch(plan, [None, *catalog], return_paths)
    base_metrics = all_metrics[0]
    option_metrics = all_metrics[1:]

    raw_results = [
        WhatIfResult(
            option=option,
            metrics=metrics,
            delta_vs_base=compute_metric_delta(metrics, base_metrics),
        )
        for option, metrics in zip(catalog, option_metrics)
    ]
    ranked_results = rank_what_if_results(raw_results)
    top_id = ranked_results[0].option.id if ranked_results else None

    elapsed_ms = (time.perf_counter() - started) * 1000.0
    return ExploreResponse(
        base_metrics=base_metrics,
        results=ranked_results,
        top_recommendation_id=top_id,
        num_scenarios=num_scenarios,
        elapsed_ms=elapsed_ms,
    )


def preview_what_if(
        plan: HouseholdPlan,
        option: WhatIfOption,
        num_scenarios: int = 2000,
        seed: int = 42,
) -> PreviewResponse:
    """Evaluate baseline + a single custom what-if option on shared legacy return paths."""
    started = time.perf_counter()

    prepared = get_prepared_returns(
        num_scenarios=num_scenarios,
        horizon_years=plan.horizon_years,
        seed=seed,
    )
    return_paths = normalize_return_paths(prepared, plan.horizon_years)
    base_metrics, candidate_metrics = evaluate_option_batch(plan, [None, option], return_paths)

    result = WhatIfResult(
        option=option,
        metrics=candidate_metrics,
        delta_vs_base=compute_metric_delta(candidate_metrics, base_metrics),
    )
    elapsed_ms = (time.perf_counter() - started) * 1000.0
    return PreviewResponse(
        base_metrics=base_metrics,
        result=result,
        num_scenarios=num_scenarios,
        elapsed_ms=elapsed_ms,
    )