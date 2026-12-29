"""Was "expected views" the right way to value creators? Settled on July, before August is scored.

Trains on January to June and plans with July posts. `k` is how much of the skew correction in
model.expected is applied: 0 is typical views, 1 is average views (used in the app).
"""
import json
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import pandas as pd

from common import DATA, RESULTS
from model import Model
from planner import choose
from prices import price

SHARES = [0, 0.5, 1]


def trial(args):
    s, out = args, []
    for scheme in ("followers", "views", "blend"):
        cost, real = price(s.subs, 10 ** s.usual, scheme), 10 ** s.y.values
        budget = min(1e6, 0.25 * cost.sum())
        own = real[choose(10 ** s.usual.values, cost, budget)].sum()
        skew = np.log(10) / 2 * ((s.hi - s.lo) / 2.5632) ** 2
        out += [(scheme, k, np.log(real[choose(10 ** (s.mid + k * skew).values, cost, budget)].sum() / own))
                for k in SHARES]
    return out


def main():
    x = pd.read_pickle(DATA / "rows.pkl")
    x = x[x.category != "News & Politics"]
    july = x[x.cut == "2019-07-01"].copy()
    july[["mid", "lo", "hi"]] = Model().fit(x[x.cut < "2019-07-01"]).predict(july)
    with ProcessPoolExecutor(4) as pool:
        rows = [r for t in pool.map(trial, [july.sample(60, random_state=i) for i in range(400)]) for r in t]
    r = pd.DataFrame(rows, columns=["scheme", "k", "log_ratio"])
    out = np.exp(r.groupby(["scheme", "k"]).log_ratio.mean()).round(2)
    out = {s: {str(k): float(v) for k, v in g.droplevel(0).items()} for s, g in out.groupby(level=0)}
    json.dump({"times_views_of_own_average_plan": out}, open(RESULTS / "july_check.json", "w"), indent=1)
    print(out)


if __name__ == "__main__":
    main()
