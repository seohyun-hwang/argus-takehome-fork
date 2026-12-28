"""Unit tests for capital market assumptions and return path generation."""

from __future__ import annotations

import numpy as np

from ..simulation.market import DEFAULT_MARKET, MarketAssumptions, generate_return_paths


def test_covariance_matrix_is_symmetric_and_positive_definite() -> None:
    cov = DEFAULT_MARKET.covariance_matrix()

    assert cov.shape == (3, 3)
    np.testing.assert_allclose(cov, cov.T)
    eigenvalues = np.linalg.eigvalsh(cov)
    assert np.all(eigenvalues > 0.0)


def test_generate_return_paths_shape_and_clipping() -> None:
    paths = generate_return_paths(horizon_years=12, num_scenarios=500, seed=7)

    assert paths.shape == (12, 500, 3)
    assert paths.dtype == np.float64
    assert np.all(paths >= -0.95)
    assert np.all(paths <= 3.0)


def test_generate_return_paths_is_deterministic_for_same_seed() -> None:
    first = generate_return_paths(horizon_years=10, num_scenarios=200, seed=42)
    second = generate_return_paths(horizon_years=10, num_scenarios=200, seed=42)
    different = generate_return_paths(horizon_years=10, num_scenarios=200, seed=43)

    np.testing.assert_array_equal(first, second)
    assert not np.array_equal(first, different)


def test_empirical_moments_match_market_assumptions() -> None:
    market = MarketAssumptions(
        mean_returns=(0.03, 0.05, 0.08),
        volatilities=(0.01, 0.06, 0.16),
        correlations=(
            (1.0, 0.25, 0.05),
            (0.25, 1.0, 0.20),
            (0.05, 0.20, 1.0),
        ),
    )
    paths = generate_return_paths(horizon_years=1, num_scenarios=50_000, seed=123, market=market)
    samples = paths[0]

    np.testing.assert_allclose(samples.mean(axis=0), market.mean_returns, atol=0.004)
    np.testing.assert_allclose(samples.std(axis=0), market.volatilities, atol=0.004)
    empirical_corr = np.corrcoef(samples, rowvar=False)
    np.testing.assert_allclose(empirical_corr, market.correlations, atol=0.025)