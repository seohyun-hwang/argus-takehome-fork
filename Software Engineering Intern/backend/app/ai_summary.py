"""Ollama-backed dual-audience (layman + financial technical) plan summarizer."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from typing import Any

from pydantic import BaseModel, Field

from .models import HouseholdPlan, PlanMetrics, WhatIfResult

OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3.2")
OLLAMA_TIMEOUT_SECONDS = float(os.getenv("OLLAMA_TIMEOUT_SECONDS", "25"))


class SummaryRequest(BaseModel):
    plan: HouseholdPlan
    base_metrics: PlanMetrics
    top_results: list[WhatIfResult] = Field(default_factory=list)
    num_scenarios: int = 2000


class SummaryResponse(BaseModel):
    layman_summary: str
    technical_summary: str
    model: str
    source: str  # "ollama" or "fallback"
    note: str | None = None


def _build_prompt_payload(req: SummaryRequest) -> dict[str, Any]:
    plan = req.plan
    base = req.base_metrics
    total_portfolio = plan.initial_cash + plan.initial_bonds + plan.initial_equities
    top_pick = req.top_results[0] if req.top_results else None

    return {
        "portfolio": {
            "total_usd": round(total_portfolio, 2),
            "cash_usd": round(plan.initial_cash, 2),
            "bonds_usd": round(plan.initial_bonds, 2),
            "equities_usd": round(plan.initial_equities, 2),
            "annual_spending_usd": round(plan.annual_spending, 2),
            "initial_withdrawal_rate_pct": round(
                (plan.annual_spending / total_portfolio * 100.0) if total_portfolio > 0 else 0.0, 2
            ),
            "horizon_years": plan.horizon_years,
            "inflation_rate_pct": round(plan.inflation_rate * 100.0, 2),
            "expense_ratio_bps": round(plan.expense_ratio * 10_000.0, 1),
            "target_mix_pct": {
                "cash": round(plan.target_cash_share * 100.0, 1),
                "bonds": round(plan.target_bond_share * 100.0, 1),
                "equities": round(plan.target_equity_share * 100.0, 1),
            },
            "success_threshold_pct": round(plan.success_threshold * 100.0, 1),
        },
        "baseline_outcome": {
            "num_scenarios": req.num_scenarios,
            "success_rate_pct": round(base.success_rate * 100.0, 1),
            "meets_target": base.meets_target,
            "median_ending_balance_usd": round(base.median_ending_balance, 2),
            "p10_ending_balance_usd": round(base.p10_ending_balance, 2),
            "mean_shortfall_usd": round(base.mean_shortfall, 2),
        },
        "top_recommendation": (
            {
                "label": top_pick.option.label,
                "category": top_pick.option.category,
                "success_rate_pct": round(top_pick.metrics.success_rate * 100.0, 1),
                "success_delta_pp": round(top_pick.delta_vs_base.success_rate * 100.0, 1),
                "median_ending_balance_usd": round(top_pick.metrics.median_ending_balance, 2),
                "median_delta_usd": round(top_pick.delta_vs_base.median_ending_balance, 2),
                "p10_ending_balance_usd": round(top_pick.metrics.p10_ending_balance, 2),
            }
            if top_pick
            else None
        ),
        "alternative_top_options": [
            {
                "label": item.option.label,
                "success_rate_pct": round(item.metrics.success_rate * 100.0, 1),
                "median_ending_balance_usd": round(item.metrics.median_ending_balance, 2),
            }
            for item in req.top_results[1:5]
        ],
    }


def _fallback_summary(req: SummaryRequest, reason: str) -> SummaryResponse:
    base = req.base_metrics
    top = req.top_results[0] if req.top_results else None
    status_phrase = "is currently on track" if base.meets_target else "falls short of your safety goal"
    top_layman = (
        f" The strongest adjustment is \"{top.option.label}\", lifting your success odds to "
        f"{top.metrics.success_rate * 100:.1f}%."
        if top
        else ""
    )
    layman = (
        f"Your current plan {status_phrase}, lasting the full {req.plan.horizon_years}-year horizon in "
        f"{base.success_rate * 100:.1f}% of simulated futures with a typical leftover balance of "
        f"${base.median_ending_balance:,.0f}.{top_layman}"
    )
    top_tech = (
        f" Top-ranked candidate ({top.option.label}) shifts survival by "
        f"{top.delta_vs_base.success_rate * 100:+.1f} pp to {top.metrics.success_rate * 100:.1f}% "
        f"and P50 terminal wealth by ${top.delta_vs_base.median_ending_balance:+,.0f}."
        if top
        else ""
    )
    technical = (
        f"Across N={req.num_scenarios:,} Monte Carlo paths ({req.plan.horizon_years}y horizon, "
        f"{req.plan.inflation_rate * 100:.1f}% CPI, {req.plan.expense_ratio * 10_000:.0f} bps fee drag), "
        f"baseline survival is {base.success_rate * 100:.1f}% vs. {req.plan.success_threshold * 100:.0f}% "
        f"target, with P50=${base.median_ending_balance:,.0f}, P10=${base.p10_ending_balance:,.0f}, "
        f"and E[shortfall]=${base.mean_shortfall:,.0f}.{top_tech}"
    )
    return SummaryResponse(
        layman_summary=layman,
        technical_summary=technical,
        model=OLLAMA_MODEL,
        source="fallback",
        note=reason,
    )


def generate_ai_summary(req: SummaryRequest) -> SummaryResponse:
    """Call local Ollama to produce separated layman and financial-technical summaries."""
    data_json = json.dumps(_build_prompt_payload(req), indent=2)
    system_prompt = (
        "You are a retirement planning analyst. Return ONLY a valid JSON object with exactly two "
        "string keys: \"layman_summary\" and \"technical_summary\".\n"
        "- layman_summary: 2-4 warm, clear sentences in everyday English with zero financial jargon "
        "(no P10/P50, basis points, or Monte Carlo jargon). State if the plan is on track and what "
        "the top recommended move means for real life.\n"
        "- technical_summary: 2-4 concise sentences in institutional financial-planning language "
        "referencing survival probability vs. threshold, P50/P10 terminal wealth, expected shortfall, "
        "withdrawal rate, and percentage-point/dollar deltas of the optimal adjustment.\n"
        "Use ONLY numbers present in the supplied JSON."
    )
    body = json.dumps(
        {
            "model": OLLAMA_MODEL,
            "stream": False,
            "format": "json",
            "options": {"temperature": 0.2},
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Simulation data:\n{data_json}"},
            ],
        }
    ).encode("utf-8")

    request = urllib.request.Request(
        f"{OLLAMA_BASE_URL}/api/chat",
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=OLLAMA_TIMEOUT_SECONDS) as resp:
            raw = json.loads(resp.read().decode("utf-8"))
        content = raw.get("message", {}).get("content", "").strip()
        if content.startswith("```"):
            content = content.strip("`").removeprefix("json").strip()
        parsed = json.loads(content)
        layman = str(parsed.get("layman_summary", "")).strip()
        technical = str(parsed.get("technical_summary", "")).strip()
        if not layman or not technical:
            return _fallback_summary(req, "Ollama returned incomplete fields; showing fallback.")
        return SummaryResponse(
            layman_summary=layman,
            technical_summary=technical,
            model=OLLAMA_MODEL,
            source="ollama",
        )
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, ValueError) as exc:
        return _fallback_summary(req, f"Ollama unavailable ({exc}); showing deterministic summary.")