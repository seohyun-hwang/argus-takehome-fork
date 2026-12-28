"""Capital market assumptions and correlated Monte Carlo return generation."""

from __future__ import annotations

from dataclasses import dataclass
import numpy as np


@dataclass(frozen=True)
class MarketAssumptions:
    """Annual arithmetic mean returns, volatilities, and correlations (cash, bonds, equities)."""

    mean_returns: tuple[float, float, float] = (0.030, 0.046, 0.085)
    volatilities: tuple[float, float, float] = (0.010, 0.062, 0.165)
    correlations: tuple[tuple[float, float, float], ...] = (
        (1.00, 0.25, 0.05),
        (0.25, 1.00, 0.20),
        (0.05, 0.20, 1.00),
    )

    def covariance_matrix(self) -> np.ndarray:
        vols = np.asarray(self.volatilities, dtype=np.float64)
        corr = np.asarray(self.correlations, dtype=np.float64)
        return np.outer(vols, vols) * corr


DEFAULT_MARKET = MarketAssumptions()


def generate_return_paths(
        horizon_years: int,
        num_scenarios: int,
        seed: int,
        market: MarketAssumptions = DEFAULT_MARKET,
) -> np.ndarray:
    """Return an array of shape (horizon_years, num_scenarios, 3) for [cash, bonds, equities]."""
    rng = np.random.default_rng(seed)
    means = np.asarray(market.mean_returns, dtype=np.float64)
    cholesky = np.linalg.cholesky(market.covariance_matrix())

    standard_normals = rng.standard_normal((horizon_years, num_scenarios, 3))
    correlated = standard_normals @ cholesky.T + means
    return np.clip(correlated, -0.95, 3.0)