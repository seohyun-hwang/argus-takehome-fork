from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache as least_recently_used_cache

import numpy

from .models import HouseholdPlan, WhatIfOption

DEFAULT_NUM_SCENARIOS = 2000
DEFAULT_SEED = 42
MAXIMUM_CACHED_CELLS = 250_000  # Up to 5,000 scenarios x 50 years per cached entry

# Annualized mean returns and covariance matrix for (cash, bonds, equities).
ASSET_MEANS = numpy.array([0.025, 0.042, 0.078], dtype=numpy.float64)
ASSET_STANDARD_DEVIATIONS = numpy.array([0.010, 0.060, 0.165], dtype=numpy.float64)
ASSET_CORRELATION_MATRIX = numpy.array(
    [
        [1.00, 0.25, 0.05],
        [0.25, 1.00, 0.20],
        [0.05, 0.20, 1.00],
    ],
    dtype=numpy.float64,
)
ASSET_COVARIANCE_MATRIX = (
        numpy.outer(ASSET_STANDARD_DEVIATIONS, ASSET_STANDARD_DEVIATIONS) * ASSET_CORRELATION_MATRIX
)

ReturnPath = list[tuple[float, float, float]]


@dataclass(frozen=True, slots=True)
class PreparedReturns:
    """Contiguous (horizon_years, scenario_count) floating-point return matrices."""

    scenario_count: int
    horizon_years: int
    cash_returns: numpy.ndarray
    bond_returns: numpy.ndarray
    equity_returns: numpy.ndarray
    return_matrix: numpy.ndarray | None = None


ReturnPathsInput = list[ReturnPath] | numpy.ndarray | PreparedReturns


def default_plan() -> HouseholdPlan:
    return HouseholdPlan()


def _draw_return_matrix(
        num_scenarios: int,
        horizon_years: int,
        seed: int,
) -> numpy.ndarray:
    """Draw deterministic (num_scenarios, horizon_years, 3) annual return paths."""
    random_number_generator = numpy.random.default_rng(seed)
    return_draws = random_number_generator.multivariate_normal(
        mean=ASSET_MEANS,
        cov=ASSET_COVARIANCE_MATRIX,
        size=(num_scenarios, horizon_years),
    )
    # Prevent unphysical returns below -95% in a single calendar year.
    return numpy.clip(return_draws, -0.95, None)


def _matrix_to_prepared_returns(return_draws: numpy.ndarray) -> PreparedReturns:
    if return_draws.ndim != 3 or return_draws.shape[2] != 3:
        raise ValueError(
            f"Expected return matrix of shape (scenarios, years, 3), got {return_draws.shape}"
        )
    if return_draws.shape[0] == 0:
        raise ValueError("return_paths must not be empty")

    cash_returns = numpy.ascontiguousarray(return_draws[:, :, 0].T, dtype=numpy.float64)
    bond_returns = numpy.ascontiguousarray(return_draws[:, :, 1].T, dtype=numpy.float64)
    equity_returns = numpy.ascontiguousarray(return_draws[:, :, 2].T, dtype=numpy.float64)
    return_matrix = numpy.ascontiguousarray(
        return_draws.transpose(1, 0, 2), dtype=numpy.float64
    )

    cash_returns.flags.writeable = False
    bond_returns.flags.writeable = False
    equity_returns.flags.writeable = False
    return_matrix.flags.writeable = False

    return PreparedReturns(
        scenario_count=int(return_draws.shape[0]),
        horizon_years=int(return_draws.shape[1]),
        cash_returns=cash_returns,
        bond_returns=bond_returns,
        equity_returns=equity_returns,
        return_matrix=return_matrix,
    )


@least_recently_used_cache(maxsize=16)
def _cached_prepared_returns(
        num_scenarios: int,
        horizon_years: int,
        seed: int,
) -> PreparedReturns:
    return_draws = _draw_return_matrix(num_scenarios, horizon_years, seed)
    return _matrix_to_prepared_returns(return_draws)


def get_prepared_returns(
        num_scenarios: int = DEFAULT_NUM_SCENARIOS,
        horizon_years: int = 20,
        seed: int = DEFAULT_SEED,
) -> PreparedReturns:
    """Return contiguous (horizon_years, scenario_count) matrices, cached for typical workloads."""
    if num_scenarios * horizon_years <= MAXIMUM_CACHED_CELLS:
        return _cached_prepared_returns(num_scenarios, horizon_years, seed)
    return_draws = _draw_return_matrix(num_scenarios, horizon_years, seed)
    return _matrix_to_prepared_returns(return_draws)


def prepare_returns(return_paths: ReturnPathsInput) -> PreparedReturns:
    """Convert PreparedReturns, a 3D matrix, or a list of return paths into PreparedReturns."""
    if isinstance(return_paths, PreparedReturns):
        return return_paths
    if isinstance(return_paths, numpy.ndarray):
        return _matrix_to_prepared_returns(return_paths)
    if not return_paths:
        raise ValueError("return_paths must not be empty")
    return _matrix_to_prepared_returns(numpy.asarray(return_paths, dtype=numpy.float64))


def generate_return_paths(
        num_scenarios: int = DEFAULT_NUM_SCENARIOS,
        horizon_years: int = 20,
        seed: int = DEFAULT_SEED,
) -> list[ReturnPath]:
    """Generate deterministic annual market return paths for (cash, bonds, equities)."""
    return_draws = _draw_return_matrix(num_scenarios, horizon_years, seed)
    return [
        [(float(year_returns[0]), float(year_returns[1]), float(year_returns[2])) for year_returns in scenario]
        for scenario in return_draws
    ]


def default_what_if_options(horizon_years: int = 20) -> list[WhatIfOption]:
    """Build the standard catalog of retirement what-if adjustments for a horizon."""
    options: list[WhatIfOption] = []

    step_years = [year for year in range(2, horizon_years, 2)]
    if not step_years and horizon_years >= 2:
        step_years = [1]

    # 1. Spending step changes
    for year in step_years:
        for spending_change in (-10_000, -6_000, -3_000, 3_000, 6_000, 10_000):
            sign = "+" if spending_change > 0 else "-"
            amount_in_thousands = abs(spending_change) // 1000
            options.append(
                WhatIfOption(
                    id=f"spend_{sign}{amount_in_thousands}k_y{year}",
                    label=f"Spending {sign}${amount_in_thousands}k/yr starting year {year}",
                    category="spending_step",
                    year=year,
                    spending_delta=float(spending_change),
                )
            )

    # 2. Allocation step shifts
    for year in step_years:
        for target_equity_share in (0.30, 0.40, 0.50, 0.65, 0.75):
            equity_percentage = round(target_equity_share * 100)
            options.append(
                WhatIfOption(
                    id=f"alloc_{equity_percentage}eq_y{year}",
                    label=f"Shift to {equity_percentage}% equities starting year {year}",
                    category="allocation_step",
                    year=year,
                    target_equity=target_equity_share,
                )
            )

    # 3. Smooth equity glidepaths from year 0 to target year
    glidepath_years = [year for year in range(6, horizon_years, 2)]
    if not glidepath_years and horizon_years >= 2:
        glidepath_years = [horizon_years - 1]
    for target_year in glidepath_years:
        for target_equity_share in (0.25, 0.35, 0.45):
            equity_percentage = round(target_equity_share * 100)
            options.append(
                WhatIfOption(
                    id=f"glide_{equity_percentage}eq_by_y{target_year}",
                    label=f"Glide to {equity_percentage}% equities by year {target_year}",
                    category="glidepath",
                    year=target_year,
                    target_equity=target_equity_share,
                )
            )

    return options