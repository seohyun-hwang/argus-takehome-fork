Hardware specs: macOS 26.5, Apple M4 chip, 10 cores, 16 GB RAM.

Runtime: Python 3.13.0, NumPy 2.5.5, FastAPI 0.168.4, Pydantic 2.14.4, Node v26.13.0

Edited on IntelliJ WebStorm

### Statement of GenAI use
No AI was used to generate this FINDINGS.md page; every word here was written by myself.

My architectural and design motivations for the project were not drafted using AI.
For example, AI is not very effective at autonomously governing visual hierarchy, color palettes, and readability.

I didn't use an agentic AI editor (like Claude Code or Cursor), but I did derive most written code from non-agentic conversations with Gemini and Claude.


## Decisions
### Frontend design
Light and dark modes were incorporated. I didn't quite have enough time to customize the optics so that they don't look so generic, but my main focus with this submission was to improve its affordance and responsiveness.

The graph-state transitions were given smooth animations so they don't feel as abrupt. The colors used on the graphs were given high mutual contrasts with consideration for colorblind accessibility. There are color theme choices provided in the settings. Ordinary least squares best-fit graphs can be toggled in or out the graph.

A lot of minor configuration options were collected into a settings window. For example, the background and opacity can now be configured by the user.

The project includes a cryptographically-hashed account management and an internal document portal. Each document can be downloaded as a two-page letter-size PDF document.

### LLM-powered UI
The project features a dynamic LLM-generated summary card.
The handler for this feature is a backend-wired local Llama instance, which is provided by Ollama. The model I used is Llama 3.2.
In case the LLM connection doesn't exist (or doesn't work), there is a deterministic fallback system.

### Development practices
The original code was preserved as much as possible such that they are compatible with readers who have become familiar with the legacy implementations.

A GitHub CI pipeline is included to run all tests automatically upon git push.

A lot of new implementation files were created, and this is to improve modularity.

### Invariants
The following invariants were identified:
- Return-path generation
- Option evaluation
- Default What-If options
- What-If exploration, comparison, and ranking

There is a testfile `backend/tests/test_legacy_parity.py` which checks whether the outputs of the new simulation code matches those of the starter code.

### Vectorized simulation
Forward Monte Carlo simulations take advantage of the Law of Large Numbers in that the average/median of indefinite repetitions of random experiments asymptotically approaches the theoretical probability of whatever outcome is being analyzed. Having said this, such a process is mostly monotonous and extremely expensive nonetheless. This makes vectorization (via NumPy in the case of Python implementation) an obvious aspect of computing Monte Carlo.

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

## Quantitative measurements
### Backend benchmarks
I put the following commands in the backend terminal to compare the legacy implementation to the updated implementation.

```python
# Command 1 -- Zsh/Python code
#
uv run python -c "
import cProfile, pstats, time
from app.starter_code.legacy_scenarios import default_plan, default_what_if_options, generate_return_paths
from app.starter_code.legacy_explorer import explore_what_ifs

plan = default_plan()
options = default_what_if_options(plan.horizon_years)

t0 = time.perf_counter()
paths = generate_return_paths(2000, plan.horizon_years, 42)
t1 = time.perf_counter()

pr = cProfile.Profile()
pr.enable()
resp = explore_what_ifs(plan, options, paths)
pr.disable()
t2 = time.perf_counter()

print(f'Legacy return path gen: {(t1 - t0)*1000:.1f} ms')
print(f'Legacy explore (120 opts x 2000 scens): {(t2 - t1)*1000:.1f} ms')
print(f'Legacy total: {(t2 - t0)*1000:.1f} ms | Top pick: {resp.top_recommendation_id}')
pstats.Stats(pr).sort_stats('cumulative').print_stats(15)
"
```
```python
# Command 2 -- Zsh/Python code
#
uv run python -c "
import statistics, time
from fastapi.testclient import TestClient
from app.main import app
from app.scenarios import _cached_prepared_returns, default_plan, default_what_if_options
from app.starter_code.legacy_explorer import explore_what_ifs as legacy_explore
from app.starter_code.legacy_scenarios import (
    default_plan as legacy_plan,
    default_what_if_options as legacy_options,
    generate_return_paths as legacy_paths,
)

client = TestClient(app)
base = default_plan()
modified = base.model_copy(update={
    'annual_spending': 78_000.0,
    'target_cash_share': 0.10,
    'target_equity_share': 0.60,
    'target_bond_share': 0.30,
    'horizon_years': 20,
})
options = default_what_if_options(20)

# 1. Starter baseline (1 run, full 2000 scenarios x 120 options)
t0 = time.perf_counter()
lp = legacy_paths(2000, 20, 42)
legacy_explore(legacy_plan(), legacy_options(20), lp)
legacy_ms = (time.perf_counter() - t0) * 1000

# 2. Cold cache + modified HouseholdPlan (POST /api/explore)
cold_times = []
for i in range(5):
    _cached_prepared_returns.cache_clear()
    payload = {'plan': modified.model_dump(), 'num_scenarios': 2000, 'seed': 42 + i}
    t0 = time.perf_counter()
    r = client.post('/api/explore', json=payload)
    assert r.status_code == 200
    cold_times.append((time.perf_counter() - t0) * 1000)

# 3. Warm return-path cache + DIFFERENT modified HouseholdPlan each call (uncached simulation)
_cached_prepared_returns.cache_clear()
client.post('/api/explore', json={'plan': base.model_dump(), 'num_scenarios': 2000, 'seed': 42})
warm_modified_times = []
for delta in (2_000, 4_000, 6_000, 8_000, 10_000):
    p = modified.model_copy(update={'annual_spending': 70_000.0 + delta})
    t0 = time.perf_counter()
    r = client.post('/api/explore', json={'plan': p.model_dump(), 'num_scenarios': 2000, 'seed': 42})
    assert r.status_code == 200
    warm_modified_times.append((time.perf_counter() - t0) * 1000)

# 4. Single-option preview (POST /api/preview) on modified plan
preview_times = []
for opt in options[:5]:
    t0 = time.perf_counter()
    r = client.post('/api/preview', json={'plan': modified.model_dump(), 'option': opt.model_dump(), 'num_scenarios': 2000, 'seed': 42})
    assert r.status_code == 200
    preview_times.append((time.perf_counter() - t0) * 1000)

print(f'Starter baseline (120 x 2000):               {legacy_ms:.1f} ms')
print(f'New /api/explore COLD (modified plan):       median {statistics.median(cold_times):.1f} ms (min {min(cold_times):.1f}, max {max(cold_times):.1f})')
print(f'New /api/explore WARM paths (modified plan): median {statistics.median(warm_modified_times):.1f} ms (min {min(warm_modified_times):.1f}, max {max(warm_modified_times):.1f})')
print(f'New /api/preview WARM paths (1 x 2000):      median {statistics.median(preview_times):.1f} ms')
print(f'Speedup (cold): {legacy_ms / statistics.median(cold_times):.1f}x | Speedup (warm paths, uncached plan): {legacy_ms / statistics.median(warm_modified_times):.1f}x')
"
```

The terminal returned as follows:
```zsh
# RESPONSE to command 1 -- Zsh
#
Legacy return path gen: 42.2 ms
Legacy explore (120 opts x 2000 scens): 24161.4 ms
Legacy total: 24203.6 ms | Top pick: glide_45eq_by_y8
         96923465 function calls (96923432 primitive calls) in 24.161 seconds

   Ordered by: cumulative time
   List reduced from 362 to 15 due to restriction <15>

   ncalls  tottime  percall  cumtime  percall filename:lineno(function)
        1    0.000    0.000   24.161   24.161 ~/argus-takehome-fork/Software Engineering Intern/backend/app/starter_code/legacy_explorer.py:57(explore_what_ifs)
      120    0.007    0.000   24.160    0.201 ~/argus-takehome-fork/Software Engineering Intern/backend/app/starter_code/legacy_explorer.py:27(compare_what_if)
      240    0.296    0.001   24.152    0.101 ~/argus-takehome-fork/Software Engineering Intern/backend/app/starter_code/legacy_simulator.py:119(evaluate_plan)
   480000   15.423    0.000   23.636    0.000 ~/argus-takehome-fork/Software Engineering Intern/backend/app/starter_code/legacy_simulator.py:59(simulate_path)
 38254830    3.548    0.000    3.548    0.000 {built-in method builtins.max}
 28360242    2.352    0.000    2.352    0.000 {built-in method builtins.abs}
 28802315    2.314    0.000    2.314    0.000 {built-in method builtins.min}
   965444    0.117    0.000    0.117    0.000 {method 'append' of 'list' objects}
      480    0.004    0.000    0.075    0.000 ~/argus-takehome-fork/Software Engineering Intern/backend/.venv/lib/python3.13/site-packages/numpy/lib/_function_base_impl.py:4065(percentile)
      480    0.001    0.000    0.067    0.000 ~/argus-takehome-fork/Software Engineering Intern/backend/.venv/lib/python3.13/site-packages/numpy/lib/_function_base_impl.py:4513(_quantile_unchecked)
      480    0.002    0.000    0.066    0.000 ~/argus-takehome-fork/Software Engineering Intern/backend/.venv/lib/python3.13/site-packages/numpy/lib/_function_base_impl.py:3828(_ureduce)
      480    0.001    0.000    0.064    0.000 ~/argus-takehome-fork/Software Engineering Intern/backend/.venv/lib/python3.13/site-packages/numpy/lib/_function_base_impl.py:4652(_quantile_ureduce_func)
      480    0.009    0.000    0.062    0.000 ~/argus-takehome-fork/Software Engineering Intern/backend/.venv/lib/python3.13/site-packages/numpy/lib/_function_base_impl.py:4727(_quantile)
      480    0.001    0.000    0.017    0.000 ~/argus-takehome-fork/Software Engineering Intern/backend/.venv/lib/python3.13/site-packages/numpy/lib/_arraysetops_impl.py:145(unique)
      480    0.002    0.000    0.016    0.000 ~/argus-takehome-fork/Software Engineering Intern/backend/.venv/lib/python3.13/site-packages/numpy/lib/_arraysetops_impl.py:350(_unique1d)
```
```zsh
# RESPONSE to command 2 -- Zsh
# 
Starter baseline (120 x 2000):               7595.0 ms
New /api/explore COLD (modified plan):       median 117.9 ms (min 115.1, max 161.7)
New /api/explore WARM paths (modified plan): median 142.3 ms (min 101.4, max 191.3)
New /api/preview WARM paths (1 x 2000):      median 5.5 ms
Speedup (cold): 64.4x | Speedup (warm paths, uncached plan): 53.4x
```
### Frontend logging

Pasted into DevTools:
```javascript
// JavaScript code -- INPUT
    
(() => {
  const origFetch = window.fetch;
  window.fetch = async (...args) => {
    const url = typeof args[0] === "string" ? args[0] : args[0].url;
    const t0 = performance.now();
    try {
      const res = await origFetch(...args);
      const tNet = performance.now() - t0;
      if (url.includes("/api/")) {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const tPaint = performance.now() - t0;
            console.log(
              `[API] ${url} | status=${res.status} | fetch=${tNet.toFixed(1)}ms | fetch+paint=${tPaint.toFixed(1)}ms | client_render=${(tPaint - tNet).toFixed(1)}ms`
            );
          })
        );
      }
      return res;
    } catch (err) {
      if (err.name === "AbortError") {
        console.log(`[API] ${url} | ABORTED after ${(performance.now() - t0).toFixed(1)}ms`);
      }
      throw err;
    }
  };

  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.duration >= 16) {
        console.log(`[UI] ${e.name} | duration=${e.duration.toFixed(1)}ms | processing=${(e.processingEnd - e.processingStart).toFixed(1)}ms`);
      }
    }
  }).observe({ type: "event", durationThreshold: 16, buffered: false });

  console.log("Frontend profiler attached. Interact with sliders, filters, and rows.");
})();
```
Original code:
```
Console -- OUTPUT

VM10763:13 [API] http://localhost:8000/api/explore | status=200 | fetch=16268.2ms | fetch+paint=16575.5ms | client_render=307.3ms
VM10763:31 [UI] pointerover | duration=248.0ms | processing=0.3ms
16VM10763:31 [UI] pointerenter | duration=248.0ms | processing=0.0ms
VM10763:31 [UI] pointerdown | duration=248.0ms | processing=0.2ms
VM10763:31 [UI] touchstart | duration=248.0ms | processing=137.0ms
VM10763:31 [UI] gotpointercapture | duration=160.0ms | processing=0.1ms
VM10763:31 [UI] pointerup | duration=160.0ms | processing=0.0ms
VM10763:31 [UI] lostpointercapture | duration=160.0ms | processing=0.0ms
VM10763:31 [UI] pointerout | duration=160.0ms | processing=0.0ms
16VM10763:31 [UI] pointerleave | duration=160.0ms | processing=0.0ms
VM10763:31 [UI] touchend | duration=160.0ms | processing=0.1ms
VM10763:13 [API] http://localhost:8000/api/explore | status=200 | fetch=16898.1ms | fetch+paint=17373.4ms | client_render=475.3ms
VM10763:31 [UI] pointerover | duration=376.0ms | processing=0.4ms
16VM10763:31 [UI] pointerenter | duration=376.0ms | processing=0.0ms
VM10763:31 [UI] pointerdown | duration=376.0ms | processing=0.0ms
VM10763:31 [UI] touchstart | duration=376.0ms | processing=273.4ms
VM10763:31 [UI] gotpointercapture | duration=376.0ms | processing=0.0ms
VM10763:31 [UI] pointerup | duration=264.0ms | processing=0.0ms
VM10763:31 [UI] lostpointercapture | duration=264.0ms | processing=0.0ms
VM10763:31 [UI] pointerout | duration=264.0ms | processing=0.1ms
VM10763:31 [UI] pointerleave | duration=264.0ms | processing=0.0ms
VM10763:31 [UI] touchend | duration=264.0ms | processing=0.0ms
VM10763:13 [API] http://localhost:8000/api/explore | status=200 | fetch=14851.2ms | fetch+paint=15169.1ms | client_render=317.9ms
```

After vectorization (benchmarked against the not-optimized frontend):
```
Console -- OUTPUT

VM99:31 [UI] touchend | duration=520.0ms | processing=0.1ms
VM107:31 [UI] pointerover | duration=624.0ms | processing=0.8ms
16VM107:31 [UI] pointerenter | duration=624.0ms | processing=0.0ms
VM107:31 [UI] pointerdown | duration=624.0ms | processing=0.1ms
VM107:31 [UI] touchstart | duration=624.0ms | processing=398.8ms
VM107:31 [UI] gotpointercapture | duration=520.0ms | processing=0.1ms
VM107:31 [UI] pointerup | duration=520.0ms | processing=0.2ms
VM107:31 [UI] lostpointercapture | duration=520.0ms | processing=0.0ms
VM107:31 [UI] pointerout | duration=520.0ms | processing=0.1ms
16VM107:31 [UI] pointerleave | duration=520.0ms | processing=0.0ms
VM107:31 [UI] touchend | duration=520.0ms | processing=0.1ms
VM99:13 [API] http://localhost:8000/api/explore | status=200 | fetch=663.1ms | fetch+paint=1163.7ms | client_render=500.6ms
VM107:13 [API] http://localhost:8000/api/explore | status=200 | fetch=663.2ms | fetch+paint=1164.4ms | client_render=501.2ms
```
After debouncing `localStorage` writes, deferring non-urgent updates, and memoizing heavy panels:
```
Console -- OUTPUT

VM99:31 [UI] touchstart | duration=88.0ms | processing=17.1ms
VM107:31 [UI] touchstart | duration=88.0ms | processing=17.1ms
VM99:13 [API] http://localhost:8000/api/explore | status=200 | fetch=278.9ms | fetch+paint=636.0ms | client_render=357.1ms
VM107:13 [API] http://localhost:8000/api/explore | status=200 | fetch=278.9ms | fetch+paint=636.2ms | client_render=357.3ms
VM99:31 [UI] pointerover | duration=56.0ms | processing=0.5ms
16VM99:31 [UI] pointerenter | duration=56.0ms | processing=0.0ms
VM99:31 [UI] pointerdown | duration=56.0ms | processing=0.1ms
VM99:31 [UI] touchstart | duration=56.0ms | processing=18.6ms
VM99:31 [UI] gotpointercapture | duration=40.0ms | processing=0.1ms
VM99:31 [UI] pointerup | duration=40.0ms | processing=0.0ms
VM99:31 [UI] lostpointercapture | duration=40.0ms | processing=0.0ms
VM99:31 [UI] pointerout | duration=40.0ms | processing=0.1ms
3VM99:31 [UI] pointerleave | duration=40.0ms | processing=0.0ms
VM99:31 [UI] pointerleave | duration=40.0ms | processing=0.1ms
12VM99:31 [UI] pointerleave | duration=40.0ms | processing=0.0ms
VM99:31 [UI] touchend | duration=40.0ms | processing=0.1ms
VM107:31 [UI] pointerover | duration=56.0ms | processing=0.5ms
16VM107:31 [UI] pointerenter | duration=56.0ms | processing=0.0ms
VM107:31 [UI] pointerdown | duration=56.0ms | processing=0.1ms
VM107:31 [UI] touchstart | duration=56.0ms | processing=18.6ms
VM107:31 [UI] gotpointercapture | duration=40.0ms | processing=0.1ms
VM107:31 [UI] pointerup | duration=40.0ms | processing=0.0ms
VM107:31 [UI] lostpointercapture | duration=40.0ms | processing=0.0ms
VM107:31 [UI] pointerout | duration=40.0ms | processing=0.1ms
3VM107:31 [UI] pointerleave | duration=40.0ms | processing=0.0ms
VM107:31 [UI] pointerleave | duration=40.0ms | processing=0.1ms
12VM107:31 [UI] pointerleave | duration=40.0ms | processing=0.0ms
VM107:31 [UI] touchend | duration=40.0ms | processing=0.1ms
VM99:13 [API] http://localhost:8000/api/explore | status=200 | fetch=352.8ms | fetch+paint=372.9ms | client_render=20.1ms
VM107:13 [API] http://localhost:8000/api/explore | status=200 | fetch=352.9ms | fetch+paint=373.1ms | client_render=20.2ms
VM99:13 [API] http://localhost:8000/api/summary | status=200 | fetch=7.6ms | fetch+paint=20.7ms | client_render=13.1ms
VM107:13 [API] http://localhost:8000/api/summary | status=200 | fetch=7.6ms | fetch+paint=20.9ms | client_render=13.3ms
```

## Conclusions
### Code profiling

When I benchmarked the legacy simulation code, the most time-consuming task was actually the code profiling (`cProfile`). The code profiling itself reported 24,161.4 ms (24.2 s), which led to a total duration of 24203.6 ms (24.2 s). Meanwhile, the unprofiled legacy code took **7,595.0 ms (7.6 s)** (given horizon_years=20) in total, which implies that `cProfile` added a ca. 3.2× overhead. In those 24.2 seconds, 96.9 million Python calls were triggered, and they are displayed to be mostly scalar max (38.3M calls), min (28.8M calls), and abs (28.4M calls), where Python's profiler was hooked for every single call.

### Redundant computations
The ncalls column shows about the legacy code that `compare_what_if` ran 120 times, `evaluate_plan` ran 240 times, and `simulate_path` ran 480,000 times (240 × 2,000), which means that **`simulate_path` was the most time-consuming operation in the original implementation**.
In that legacy code, `np.percentile` only took 0.075 s (0.3% of profiled time), which makes the effect of `NumPy` to the overall duration negligible compared to that of `simulate_path` (and definitely less than the 7.6 s duration of the unprofiled code).

The baseline plan only needs to be calculated once. As seen below, compare_what_if is called in a loop, and base_metrics is calculated way too many times more than just once.

```python
# PYTHON code -- backend/app/starter_code/legacy_explorer.py
def compare_what_if(
        # ...
) -> tuple[PlanMetrics, WhatIfResult]:
    # ...
    base_metrics = evaluate_plan(base_plan, return_paths)
    candidate_metrics = evaluate_plan(base_plan, return_paths, option=option)
# ...

def explore_what_ifs(
        # ...
) -> ExploreResponse:
    # ...
    for option in options:
        base_metrics, result = compare_what_if(base_plan, option, return_paths)
        results.append(result)
    # ...
```
```python
# PYTHON code -- backend/app/starter_code/legacy_simulator.py
def evaluate_plan(
        # ... 
) -> PlanMetrics:
    # ...

    for path in return_paths:
        ending, shortfall, survived = simulate_path(plan, schedule, path)
        ending_balances.append(ending)
        shortfalls.append(shortfall)
        if survived:
            survived_count += 1
    # ...
```

Vectorization improves performance by 50-65 times, reducing the 7,595.0 ms total of the legacy code to 115.1-191.3 ms in the vectorized code.

### Warm vs. Cold return-path cache
Intuitively, a warm cache would lead to a performance boost over a cold cache. In this case, to have a warm cache is to use the `PreparedReturns` fixed seed. However, it appears that **the warm run doesn't actually beat the cold run**. In fact, in our case, cold had a lower median duration (117.9 ms) than warm (142.3 ms). It is worth noting that warm had the fastest single run (101.4 ms), but warm had a higher variance than cold.

In the starter code, the 42.2 ms duration in `generate_return_paths` can be explained by the slow Python list-of-tuples conversion at the end of the path generation. In the new code, data stays in NumPy for the whole time, and computations are extremely fast to the point where cache-misses are negligible such that return-path computation takes less than 1 ms. At that point, **the ca. 24 ms gap between cold and warm medians can be explained by unremarkable OS scheduling noise**.

### End-to-End API and UI performance
In the legacy code, the `horizon_years` value was different for the backend (horizon_years=20) and frontend (horizon_years=30). The median fetch for the backend is 7,595.0 ms and the median fetch for the frontend is 16,268.2 ms, which means that the `horizon_years` difference accounted for a 2.14x duration difference between backend and frontend.

Additionally in legacy code, every time a slider is moved in the user-interface, the change is synchronously persisted to storage and new slider states are synchronously cached on the site. By debouncing `localStorage` writes and memoizing performance-heavy panels, this change boosted the end-to-end performance from 398.8 ms (given horizon_years=30) down to ca. 17.1–18.6 ms, i.e. by 21.4–23.3×; this also means a 7.1–11.1× shorter total duration (624.0 ms to 56.0–88.0 ms).
