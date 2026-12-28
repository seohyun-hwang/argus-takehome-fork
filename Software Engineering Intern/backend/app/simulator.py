"""Public simulator entry points delegating to backend.app.simulation sub-modules."""

from __future__ import annotations

import time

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
    generate_what_if_catalog,
    rank_what_if_results,
)

__all__ = [
    "explore_what_ifs",
    "generate_what_if_catalog",
    "preview_what_if",
    "rank_what_if_results",
]


def explore_what_ifs(
        plan: HouseholdPlan,
        num_scenarios: int = 2000,
        seed: int = 42,
) -> ExploreResponse:
    """Evaluate baseline + full what-if catalog on shared Monte Carlo return paths."""
    started = time.perf_counter()

    return_paths = generate_return_paths(plan.horizon_years, num_scenarios, seed)
    catalog = generate_what_if_catalog(plan)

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
    """Evaluate baseline + a single custom what-if option on shared return paths."""
    started = time.perf_counter()

    return_paths = generate_return_paths(plan.horizon_years, num_scenarios, seed)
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