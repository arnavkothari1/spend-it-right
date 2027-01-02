"""Check 4: do plans built on our forecasts get more real views?

Each trial draws 60 creators and spends one budget four ways: on our
forecasts, on each creator's own average, on that average with the same allowance for big hits that
our forecasts get, and on the most-followed creators. Outcomes are the August posts.
Prices are simulated, so three pricing assumptions are shown side by side. Intervals come from
redrawing the creators themselves, because trials that share creators are not independent.
"""
import json
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import pandas as pd

from common import DATA, RESULTS
from model import expected
from planner import choose, in_order
from prices import price

POOL, FULL_BUDGET, REDRAWS, TRIALS = 60, 1_000_000, 200, 40
SCHEMES = ("followers", "views", "blend")
OUT = RESULTS / "plan_test.json"


def total_range(s, rng, n=1000):
    """80% range for a plan's total views, treating creators as independent."""
    z = rng.standard_normal((n, len(s)))
    m, lo, hi = s.mid.values, s.lo.values, s.hi.values
    return np.percentile((10 ** (m + np.where(z < 0, z * (m - lo), z * (hi - m)) / 1.2816)).sum(1), [10, 90])


def trial(s, scheme):
    cost, real = price(s.subs, 10 ** s.usual, scheme), 10 ** s.y.values
    budget = min(FULL_BUDGET, 0.25 * cost.sum())          # keep it a real choice
    plans = {"ours": choose(expected(s.mid, s.lo, s.hi), cost, budget),
             "own_average": choose(10 ** s.usual.values, cost, budget),
             "own_average_skewed": choose(10 ** (s.usual + np.log(10) / 2 * s.spread ** 2).values, cost, budget),
             "most_followed": in_order(np.argsort(-s.subs.values), cost, budget)}
    return {k: real[v].sum() for k, v in plans.items()}, s.iloc[plans["ours"]]


def redraw(seed):
    """Log ratios averaged over trials; seed 0 uses the creators as they are."""
    d, r = pd.read_pickle(DATA / "test_predictions.pkl"), np.random.default_rng(seed)
    if seed:
        d = d.iloc[r.integers(0, len(d), len(d))]         # keep repeats: dropping them narrows the interval
    rows = []
    for _ in range(TRIALS * (10 if seed == 0 else 1)):
        # 60 different creators; a redraw holds repeats, so draw extra and keep the first of each.
        at = r.choice(len(d), POOL * 3 if seed else POOL, replace=False)
        s = d.iloc[at[np.sort(np.unique(d.index.values[at], return_index=True)[1])[:POOL]]]
        for scheme in SCHEMES:
            t, picked = trial(s, scheme)
            lo, hi = total_range(picked, r) if seed == 0 else (0, 0)
            rows.append((scheme, lo <= t["ours"] <= hi, np.log(t["ours"] / t["own_average"]), np.log(t["ours"] / t["most_followed"]),
                         np.log(t["ours"] / t["own_average_skewed"])))
    return pd.DataFrame(rows, columns=["scheme", "inside", "own_average", "most_followed", "own_average_skewed"])


def main():
    with ProcessPoolExecutor(4) as pool:
        first, *rest = pool.map(redraw, range(REDRAWS + 1))
    out = {}
    for scheme in SCHEMES:
        a = first[first.scheme == scheme]
        out[scheme] = {"trials": len(a), "total_inside_80": round(float(a.inside.mean()), 2)}
        for k in ("own_average", "most_followed", "own_average_skewed"):
            means = [x.loc[x.scheme == scheme, k].mean() for x in rest]
            out[scheme][k] = {"times_views": round(float(np.exp(a[k].mean())), 2),
                              "times_views_95": [round(float(np.exp(v)), 2) for v in np.percentile(means, [2.5, 97.5])],
                              "wins": round(float((a[k] > 0).mean()), 2)}
    json.dump(out, open(OUT, "w"), indent=1)
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
