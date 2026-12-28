Hardware specs: MacBook Pro, Apple M4 chip, 16 GB RAM.
Edited on IntelliJ WebStorm

### Statement of GenAI use
No AI was used to generate this FINDINGS.md page; every word here was written by myself.

My architectural and design motivations for the project were not drafted using AI.
For example, AI is not very effective at autonomously governing visual hierarchy, color palettes, and readability.

I didn't use an agentic AI editor (like Claude Code or Cursor), but I did derive most written code from non-agentic conversations with Gemini and Claude.


## Decisions
### Frontend design
Light and dark modes were incorporated. I didn't quite have enough time to customize the optics so that they don't look so generic, but my main focus with this submission was to improve its affordability and speed of accessibility.

The graph-state transitions were given smooth animations so they don't feel as abrupt. The colors used on the graphs were given high mutual contrasts with consideration for colorblind accessibility. There are color theme choices provided in the settings. Ordinary least squares best-fit graphs can be toggled in or out the graph.

A lot of minor configuration options were collected into a settings window. For example, the background and opacity can now be configured by the user.

The project includes a cryptographically-hashed account management and an internal document portal. Each document can be downloaded as a two-page letter-size PDF document.

### LLM-powered UI
The project features a dynamic LLM-generated summary card.
The handler for this feature is a backend-wired local Llama instance, which is provided by Ollama. The model I used is Llama 3.2.
In case the LLM connection doesn't exist (or doesn't work), there is a deterministic fallback system.

### Development practices
The original code was preserved as much as possible such that they are compatible with readers who have become familiar with the legacy implementations.

A lot of new files were created, and this is to ensure 1. modularity and 2. keeping most files' contents below 200 lines.


### Vectorized simulation
Forward Monte Carlo simulations take advantage of the Law of Large Numbers in that the indefinite repetition of random experiments asymptotically approaches the theoretical probability of whatever outcome is being analyzed. Having said this, such a process is mostly monotonous and extremely expensive nonetheless. This makes vectorization (via NumPy in the case of Python implementation) an obvious aspect of computing Monte Carlo.

In the original code of `./backend/app/...`, scenarios appeared to be looped through sequentially.
This is a serious UX problem, as it takes roughly 10 seconds for the program to refresh metrics every time any configuration is updated by the user.
Large repetitive loops should be vectorized, as they are extremely time-consuming even if the embedded algorithm isn't that computationally intensive.
By vectorizing computations via NumPy from start to end, this process is cut down to less than 1 second.

Granted, the original code of `scenarios.py` and `simulator.py` have NumPy implementations already.
Nonetheless, they are converted back into tuples, as shown below, and this drastically drags performance.

```python
# Python code
# EXAMPLE from backend/app/scenarios.py
# ==========

def generate_return_paths(
        num_scenarios: int = DEFAULT_NUM_SCENARIOS,
        horizon_years: int = 20,
        seed: int = DEFAULT_SEED,
) -> list[ReturnPath]:
    # ...
    # 2000 * 20 years are packed into a NumPy array, then immediately unpacked into tuples.
    draws = np.clip(draws, -0.95, None)
    return [
        # ??? Converted back to tuples here
        [(float(r[0]), float(r[1]), float(r[2])) for r in scenario]
        for scenario in draws
    ]
```
```python
# Python code
# EXAMPLE from backend/app/simulator.py
# ==========

def evaluate_plan(
    plan: HouseholdPlan,
    return_paths: list[ReturnPath],
    option: WhatIfOption | None = None,
) -> PlanMetrics:
    # ...
    # ??? Unvectorized looping
    for path in return_paths:
        # ??? Using tuple instead of NumPy vector
        ending, shortfall, survived = simulate_path(plan, schedule, path)
        ending_balances.append(ending)
        shortfalls.append(shortfall)
        if survived:
            survived_count += 1

    num_scenarios = len(return_paths)
    success_rate = survived_count / num_scenarios
    balances_arr = np.asarray(ending_balances, dtype=np.float64)

    return PlanMetrics(
        # ...
    )
```

