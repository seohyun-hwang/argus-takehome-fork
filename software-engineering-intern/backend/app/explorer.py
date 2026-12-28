"""API-facing exploration facade bridging main.py to simulator.py."""

from __future__ import annotations

import time
from collections.abc import Sequence
from typing import Any

import numpy as np

from .models import (
    ExploreResponse,
    HouseholdPlan,
    PreviewResponse,
    WhatIfOption,
    WhatIfResult,
)
from .simulation import (
    compute_metric_delta,
    evaluate_option_batch,
    generate_return_paths,
)
from .simulator import (
    explore_what_ifs as _run_default_explore,
    generate_what_if_catalog,
    preview_what_if as _run_preview,
    rank_what_if_results,
)

__all__ = [
    "explore_what_ifs",
    "generate_what_if_catalog",
    "preview_what_if",
    "rank_what_if_results",
]


def _resolve_simulation_params(
        prepared_returns: Any,
        num_scenarios: int,
        seed: int,
) -> tuple[int, int]:
    """Extract (num_scenarios, seed) from PreparedReturns or an ndarray when supplied."""
    if prepared_returns is None:
        return num_scenarios, seed

    resolved_seed = int(getattr(prepared_returns, "seed", seed))

    for attr in ("num_scenarios", "n_scenarios", "scenarios"):
        value = getattr(prepared_returns, attr, None)
        if isinstance(value, int) and value > 0:
            return value, resolved_seed

    for attr in ("returns", "return_paths", "equities", "equity_returns", "cash", "bonds"):
        arr = getattr(prepared_returns, attr, None)
        if isinstance(arr, np.ndarray) and arr.ndim >= 2:
            inferred = int(arr.shape[1] if arr.ndim == 3 else max(arr.shape[0], arr.shape[1]))
            if inferred > 0:
                return inferred, resolved_seed

    if isinstance(prepared_returns, np.ndarray) and prepared_returns.ndim == 3:
        return int(prepared_returns.shape[1]), resolved_seed

    return num_scenarios, resolved_seed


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

    resolved_scenarios, resolved_seed = _resolve_simulation_params(
        prepared_returns, num_scenarios, seed
    )

    if options is None:
        response = _run_default_explore(
            plan, num_scenarios=resolved_scenarios, seed=resolved_seed
        )
        if started_at is None:
            return response
        elapsed_ms = (time.perf_counter() - start) * 1000.0
        return response.model_copy(update={"elapsed_ms": elapsed_ms})

    option_list = list(options)
    return_paths = generate_return_paths(plan.horizon_years, resolved_scenarios, resolved_seed)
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
    """Evaluate baseline + a single custom what-if option via simulator.py."""
    start = started_at if started_at is not None else time.perf_counter()

    if isinstance(prepared_returns, int):
        num_scenarios = prepared_returns
        prepared_returns = None

    resolved_scenarios, resolved_seed = _resolve_simulation_params(
        prepared_returns, num_scenarios, seed
    )
    response = _run_preview(
        plan, option, num_scenarios=resolved_scenarios, seed=resolved_seed
    )
    if started_at is None:
        return response
    elapsed_ms = (time.perf_counter() - start) * 1000.0
    return response.model_copy(update={"elapsed_ms": elapsed_ms})