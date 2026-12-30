"""API-facing exploration facade bridging main.py to simulator.py."""

from __future__ import annotations

import time
from collections.abc import Sequence
from typing import Any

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
    ReturnPathsInput,
    default_what_if_options,
    get_prepared_returns,
)
from .simulation import (
    compute_metric_delta,
    evaluate_option_batch,
)
from .simulator import (
    generate_what_if_catalog,
    normalize_return_paths,
    rank_what_if_results,
)

__all__ = [
    "compare_what_if",
    "explore_what_ifs",
    "generate_what_if_catalog",
    "preview_what_if",
    "rank_what_if_results",
]


def _resolve_return_paths(
        plan: HouseholdPlan,
        prepared_returns: Any,
        num_scenarios: int,
        seed: int,
) -> np.ndarray:
    """Use supplied return paths directly when provided; otherwise generate cached legacy paths."""
    if prepared_returns is not None:
        return normalize_return_paths(prepared_returns, plan.horizon_years)
    prepared = get_prepared_returns(
        num_scenarios=num_scenarios,
        horizon_years=plan.horizon_years,
        seed=seed,
    )
    return normalize_return_paths(prepared, plan.horizon_years)


def compare_what_if(
        plan: HouseholdPlan,
        option: WhatIfOption,
        return_paths: ReturnPathsInput,
) -> tuple[PlanMetrics, WhatIfResult]:
    """Evaluate baseline and a single what-if option on shared return paths."""
    path_array = normalize_return_paths(return_paths, plan.horizon_years)
    base_metrics, option_metrics = evaluate_option_batch(
        plan, [None, option], path_array
    )
    result = WhatIfResult(
        option=option,
        metrics=option_metrics,
        delta_vs_base=compute_metric_delta(option_metrics, base_metrics),
    )
    return base_metrics, result


def explore_what_ifs(
        plan: HouseholdPlan,
        options: Sequence[WhatIfOption] | int | None = None,
        prepared_returns: Any = None,
        *,
        num_scenarios: int = 2000,
        seed: int = 42,
        started_at: float | None = None,
) -> ExploreResponse:
    """Evaluate baseline + what-if options and return a ranked ExploreResponse."""
    start = started_at if started_at is not None else time.perf_counter()

    # Support positional simulator.py style: explore_what_ifs(plan, 2000, 42)
    if isinstance(options, int):
        num_scenarios = options
        options = None
        if isinstance(prepared_returns, int):
            seed = prepared_returns
            prepared_returns = None

    option_list = (
        list(options)
        if options is not None
        else default_what_if_options(plan.horizon_years)
    )
    return_paths = _resolve_return_paths(plan, prepared_returns, num_scenarios, seed)
    resolved_scenarios = int(return_paths.shape[1])

    all_metrics = evaluate_option_batch(plan, [None, *option_list], return_paths)
    base_metrics = all_metrics[0]
    option_metrics = all_metrics[1:]

    raw_results = [
        WhatIfResult(
            option=option,
            metrics=metrics,
            delta_vs_base=compute_metric_delta(metrics, base_metrics),
        )
        for option, metrics in zip(option_list, option_metrics)
    ]
    ranked_results = rank_what_if_results(raw_results)
    top_id = ranked_results[0].option.id if ranked_results else None

    elapsed_ms = (time.perf_counter() - start) * 1000.0
    return ExploreResponse(
        base_metrics=base_metrics,
        results=ranked_results,
        top_recommendation_id=top_id,
        num_scenarios=resolved_scenarios,
        elapsed_ms=elapsed_ms,
    )


def preview_what_if(
        plan: HouseholdPlan,
        option: WhatIfOption,
        prepared_returns: Any = None,
        *,
        num_scenarios: int = 2000,
        seed: int = 42,
        started_at: float | None = None,
) -> PreviewResponse:
    """Evaluate baseline + a single custom what-if option on shared return paths."""
    start = started_at if started_at is not None else time.perf_counter()

    if isinstance(prepared_returns, int):
        num_scenarios = prepared_returns
        prepared_returns = None

    return_paths = _resolve_return_paths(plan, prepared_returns, num_scenarios, seed)
    resolved_scenarios = int(return_paths.shape[1])

    base_metrics, candidate_metrics = evaluate_option_batch(
        plan, [None, option], return_paths
    )
    result = WhatIfResult(
        option=option,
        metrics=candidate_metrics,
        delta_vs_base=compute_metric_delta(candidate_metrics, base_metrics),
    )
    elapsed_ms = (time.perf_counter() - start) * 1000.0
    return PreviewResponse(
        base_metrics=base_metrics,
        result=result,
        num_scenarios=resolved_scenarios,
        elapsed_ms=elapsed_ms,
    )