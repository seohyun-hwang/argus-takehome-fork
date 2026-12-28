"""Modular Monte Carlo retirement simulation package."""

from .catalog import generate_what_if_catalog, rank_what_if_results
from .engine import compute_metric_delta, evaluate_option_batch, simulate_batch
from .market import MarketAssumptions, generate_return_paths
from .schedules import build_batch_schedules, build_option_schedule

__all__ = [
    "MarketAssumptions",
    "build_batch_schedules",
    "build_option_schedule",
    "compute_metric_delta",
    "evaluate_option_batch",
    "generate_return_paths",
    "generate_what_if_catalog",
    "rank_what_if_results",
    "simulate_batch",
]