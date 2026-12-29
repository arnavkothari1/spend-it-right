"""Rolling test on later posts: train before each cut-off, score posts after it."""
import json

import numpy as np
import pandas as pd
from scipy.stats import spearmanr
from sklearn.ensemble import HistGradientBoostingRegressor as GBM

from dataset2024 import HISTORY, HORIZON, POST, ROOT, add_features, growth_curve, load_posts

CUTS = ["2024-11-26", "2024-11-27", "2024-11-28", "2024-11-29", "2024-11-30",
        "2024-12-01", "2024-12-03"]
MIN_HISTORY = 3


def day(s):
    return pd.Timestamp(s).timestamp() / 86400


def gbm(loss="absolute_error", q=None, **kw):
    p = dict(max_iter=150, learning_rate=0.05, min_samples_leaf=60, l2_regularization=5.0,
             max_leaf_nodes=15, random_state=0)
    p.update(kw)
    return GBM(loss=loss, quantile=q, **p)


class Model:
    """Expected post views (all posts), corrected by how the creator usually compares."""

    def fit(self, tr, calib_share=0.25):
        self.base = gbm(max_iter=200).fit(tr[POST], tr.y)
        h = tr[tr.n_history >= 1]
        edge = np.quantile(h.t0, 1 - calib_share)
        fit, cal = h[h.t0 < edge], h[h.t0 >= edge]
        F = self._f(fit)
        r = fit.y - fit.usual
        self.mid = gbm().fit(F, r)
        self.lo, self.hi = gbm("quantile", 0.1).fit(F, r), gbm("quantile", 0.9).fit(F, r)
        # widen or narrow the range so 80% of held-back posts fall inside it
        p = self.raw(cal)
        miss = np.maximum(p.lo - cal.y.values, cal.y.values - p.hi)
        self.adj = float(np.quantile(miss, min(1, 0.8 * (1 + 1 / len(miss)))))
        self.n_fit, self.n_cal = len(fit), len(cal)
        self.mid = gbm().fit(self._f(h), h.y - h.usual)
        return self

    def _f(self, d):
        X = d[POST + HISTORY].copy()
        X["vs_expected"] = d.usual - self.base.predict(d[POST])
        return X

    def raw(self, d):
        F, u = self._f(d), d.usual.values
        m, lo, hi = u + self.mid.predict(F), u + self.lo.predict(F), u + self.hi.predict(F)
        return pd.DataFrame({"mid": m, "lo": np.minimum(lo, m), "hi": np.maximum(hi, m)}, d.index)

    def predict(self, d):
        p = self.raw(d)
        p.lo = np.minimum(p.lo - self.adj, p.mid)
        p.hi = np.maximum(p.hi + self.adj, p.mid)
        return p


def interval(gain, creators, n=600):
    g = pd.DataFrame({"c": creators, "g": gain}).groupby("c").g.agg(["sum", "count"]).values
    r = np.random.default_rng(0)
    b = [(lambda z: z[:, 0].sum() / z[:, 1].sum())(g[r.integers(0, len(g), len(g))]) for _ in range(n)]
    return [round(float(x), 4) for x in np.percentile(b, [2.5, 97.5])]


def score(t, p):
    y = t.y.values
    e = {"model": p.mid.values, "own_average": t.usual.values}
    out = {"posts": len(t), "creators": int(t.channel_title.nunique())}
    for k, v in e.items():
        out[k + "_mae"] = round(float(np.abs(v - y).mean()), 4)
    out["gain"] = round(out["own_average_mae"] - out["model_mae"], 4)
    out["gain_95"] = interval(np.abs(e["own_average"] - y) - np.abs(e["model"] - y), t.channel_title.values)
    out["lift_rho"] = round(float(spearmanr(p.mid - t.usual, t.y - t.usual)[0]), 3)
    out["inside_80"] = round(float(((y >= p.lo) & (y <= p.hi)).mean()), 3)
    out["range_width"] = round(float((p.hi - p.lo).median()), 3)
    return out


def run():
    d0 = load_posts()
    res, pooled = [], []
    for i, c in enumerate(CUTS):
        cut, end = day(c), day(CUTS[i + 1]) if i + 1 < len(CUTS) else 1e9
        d = add_features(d0.copy(), growth_curve(d0, cut))
        tr = d[d.t0 + HORIZON <= cut]
        te = d[(d.t0 >= cut) & (d.t0 < end) & (d.n_history >= MIN_HISTORY)]
        m = Model().fit(tr)
        p = m.predict(te)
        subs = np.polyval(np.polyfit(tr.log_subs, tr.y, 1), te.log_subs)
        r = {"cut": c, "train_history": m.n_fit + m.n_cal, **score(te, p),
             "followers_mae": round(float(np.abs(subs - te.y).mean()), 4)}
        res.append(r)
        pooled.append(te.assign(mid=p.mid, lo=p.lo, hi=p.hi, cut=c, subs_pred=subs))
        print(r, flush=True)
    a = pd.concat(pooled)
    P = a[["mid", "lo", "hi"]]
    total = {"cut": "all", **score(a, P)}
    ns = a[a.category != 25]
    nonews = {"cut": "all, no news", **score(ns, ns[["mid", "lo", "hi"]])}
    print(total, nonews, sep="\n")
    (ROOT / "results").mkdir(exist_ok=True)
    json.dump({"cuts": res, "all": total, "no_news": nonews}, open(ROOT / "results/rolling_2024.json", "w"), indent=1)
    (ROOT / "data").mkdir(exist_ok=True)
    a.drop(columns=["curve"]).to_pickle(ROOT / "data/rows_2024.pkl")


if __name__ == "__main__":
    run()
