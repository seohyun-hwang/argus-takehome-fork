"""Runs all legacy_* files of the starter_code package with respect to the current directory arrangement.
Does not implement LLM routing."""
from dataclasses import asdict, is_dataclass
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Adjust these imports to match your filenames inside app/starter_code
from app.starter_code.legacy_explorer import explore_what_ifs as legacy_explore
from app.starter_code.legacy_models import HouseholdPlan as LegacyPlan
from app.starter_code.legacy_scenarios import default_what_if_options as legacy_options
from app.starter_code.legacy_scenarios import generate_return_paths as legacy_returns

from app.models import ExploreRequest  # current request schema

legacy_app = FastAPI()
legacy_app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def to_dict(obj):
    if is_dataclass(obj):
        return asdict(obj)
    if hasattr(obj, "model_dump"):
        return obj.model_dump()
    return obj


@legacy_app.post("/api/explore")
def explore_legacy(req: ExploreRequest):
    plan_data = to_dict(req.plan)
    legacy_plan = LegacyPlan(**plan_data)
    options = legacy_options(legacy_plan.horizon_years)
    return_paths = legacy_returns(req.num_scenarios, legacy_plan.horizon_years, req.seed)

    # Sanity check if options still holds a nested list
    if options and isinstance(options[0], list):
        raise TypeError(
            f"Expected list[WhatIfOption] from legacy_options ({legacy_options}), "
            f"got list[list] with first item: {type(options[0][0]).__name__ if options[0] else 'empty'}"
        )

    response = legacy_explore(
        base_plan=legacy_plan,
        options=options,
        return_paths=return_paths,
    )
    return to_dict(response)


if __name__ == "__main__":
    uvicorn.run(legacy_app, host="127.0.0.1", port=8000)
