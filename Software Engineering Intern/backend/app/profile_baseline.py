from __future__ import annotations

import cProfile as code_profiler
import platform
import pstats as profiler_statistics
import sys as system
import time

from .explorer import explore_what_ifs
from .scenarios import default_plan, default_what_if_options, generate_return_paths


def main() -> None:
    print(f"Python: {system.version.split()[0]} | Platform: {platform.platform()}")
    print(f"Processor: {platform.processor() or platform.machine()}")

    plan = default_plan()
    options = default_what_if_options(plan.horizon_years)

    generation_start_seconds = time.perf_counter()
    return_paths = generate_return_paths(
        num_scenarios=2000,
        horizon_years=plan.horizon_years,
        seed=42,
    )
    generation_duration_milliseconds = (time.perf_counter() - generation_start_seconds) * 1000.0

    profiler = code_profiler.Profile()
    exploration_start_seconds = time.perf_counter()
    profiler.enable()
    response = explore_what_ifs(plan, options, return_paths)
    profiler.disable()
    exploration_duration_milliseconds = (time.perf_counter() - exploration_start_seconds) * 1000.0

    print(f"Return path generation: {generation_duration_milliseconds:.1f} milliseconds")
    print(f"Explore 120 options across 2,000 paths: {exploration_duration_milliseconds:.1f} milliseconds")
    print(
        f"Total time: {generation_duration_milliseconds + exploration_duration_milliseconds:.1f} milliseconds"
        f" | Top recommendation: {response.top_recommendation_id}"
    )
    print("\nTop 20 functions by cumulative time:")
    profiler_statistics.Stats(profiler).sort_stats("cumtime").print_stats(20)


if __name__ == "__main__":
    main()