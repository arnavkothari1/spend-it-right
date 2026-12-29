"""Load the public view-count dataset and build features known before each post.

Source: Gustav Sloth, "YouTube Videos With View Count Time Series", CC BY 4.0,
https://zenodo.org/records/14602718 (videos.pkl).
"""
import pickle
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import HashingVectorizer

ROOT = Path(__file__).resolve().parents[2]
RAW = next((p for p in (ROOT / "data/videos.pkl", ROOT.parent / "data_check/videos.pkl") if p.exists()),
           ROOT / "data/videos.pkl")
HORIZON = 3.0        # days after first sighting at which views are scored
MAX_HISTORY = 10     # earlier posts used for "usual" performance

_ALLOWED = {
    ("pandas.core.frame", "DataFrame"), ("pandas._libs.internals", "_unpickle_block"),
    ("pandas.core.indexes.base", "_new_Index"), ("pandas.core.indexes.base", "Index"),
    ("pandas.core.internals.managers", "BlockManager"),
    ("pandas.core.indexes.range", "RangeIndex"),
    ("numpy._core.multiarray", "_reconstruct"), ("numpy._core.multiarray", "scalar"),
    ("numpy", "ndarray"), ("numpy", "dtype"), ("builtins", "slice"),
    ("datetime", "datetime"), ("datetime", "timezone"), ("datetime", "timedelta"),
}


class SafeUnpickler(pickle.Unpickler):
    """Refuse anything in the pickle except plain table, array and date types."""

    def find_class(self, module, name):
        if (module, name) not in _ALLOWED:
            raise pickle.UnpicklingError(f"blocked {module}.{name}")
        return super().find_class(module, name)


def views_at(curve, days):
    """Views `days` after first sighting, or NaN if tracking stopped earlier."""
    age = curve[:, 0] - curve[0, 0]
    return np.nan if age[-1] < days else float(np.interp(days, age, curve[:, 1]))


def load_posts(path=RAW):
    with open(path, "rb") as f:
        d = SafeUnpickler(f).load()
    d = d.drop_duplicates("video_id").reset_index(drop=True)
    d["curve"] = d.view_timeseries.map(
        lambda s: np.array([(t.timestamp() / 86400, v or 0) for v, t in s], float))
    d["t0"] = d.curve.map(lambda c: c[0, 0])
    d["views"] = d.curve.map(lambda c: views_at(c, HORIZON))
    d = d[d.views > 0].sort_values("t0", kind="stable").reset_index(drop=True)
    d["y"] = np.log10(d.views)
    d["subscribers"] = pd.to_numeric(d.subscribers, errors="coerce")
    d["duration"] = pd.to_numeric(d.duration, errors="coerce")
    d["category"] = d.category.astype(int)
    d["title"] = d.title.fillna("").astype(str)
    return d.drop(columns=["view_timeseries", "blacklisted", "thumbnail_url"])


def growth_curve(d, before):
    """Median log10 growth from age a to HORIZON, from posts matured by `before`."""
    ages = np.arange(0, HORIZON + 0.01, 0.25)
    rows = []
    for c, y in zip(d.curve[d.t0 + HORIZON <= before], d.y[d.t0 + HORIZON <= before]):
        rows.append(y - np.log10(np.maximum(np.interp(ages, c[:, 0] - c[0, 0], c[:, 1]), 1)))
    return ages, np.median(rows, axis=0)


def add_features(d, growth):
    """History features use only readings taken before the new post was first seen."""
    ages, grow = growth
    vec = HashingVectorizer(analyzer="char_wb", ngram_range=(3, 4), n_features=2 ** 16)
    X = vec.transform(d.title)
    cols = {k: np.full(len(d), np.nan) for k in
            ("usual", "spread", "last", "similar", "matured", "gap", "trend", "len_usual")}
    count = np.zeros(len(d), int)
    evidence = [[] for _ in range(len(d))]   # what was known of each creator's earlier posts
    titles = d.title.values
    seen = {}
    imagined = d.imagined.values if "imagined" in d else np.zeros(len(d), bool)
    t0, curves, dur = d.t0.values, d.curve.values, np.log10(d.duration.clip(lower=1)).values
    for i, ch in enumerate(d.channel_title.values):
        past, est, ripe = seen.setdefault(ch, []), [], []
        for j in past[-MAX_HISTORY:]:
            c, age = curves[j], t0[i] - t0[j]
            known = c[:, 0] < t0[i]
            if age < 0.75 or not known.any():
                continue            # too fresh to say anything
            k = c[known]
            if age >= HORIZON and k[-1, 0] - t0[j] >= HORIZON:
                v = np.log10(max(np.interp(HORIZON, k[:, 0] - t0[j], k[:, 1]), 1))
                ripe.append(v)
            else:
                a = min(k[-1, 0] - t0[j], HORIZON)
                v = np.log10(max(k[-1, 1], 1)) + np.interp(a, ages, grow)
            est.append((j, v))
        count[i] = len(est)
        if est:
            evidence[i] = [(titles[j], v) for j, v in est]
            js, vs = np.array([e[0] for e in est]), np.array([e[1] for e in est])
            sim = np.asarray((X[js] @ X[i].T).todense()).ravel()
            w = np.exp(6 * np.minimum(sim, 0.6))   # a repeat title counts as "very similar", not identical
            cols["usual"][i], cols["spread"][i], cols["last"][i] = vs.mean(), vs.std(), vs[-1]
            cols["similar"][i] = (w * vs).sum() / w.sum() - vs.mean()
            cols["gap"][i] = t0[i] - t0[js[-1]]
            cols["trend"][i] = vs[-3:].mean() - vs.mean()
            cols["len_usual"][i] = dur[js].mean()
            if ripe:
                cols["matured"][i] = np.mean(ripe)
        if not imagined[i]:      # planned posts are never evidence
            past.append(i)
    for k, v in cols.items():
        d[k] = v
    d["n_history"] = count
    d["past"] = evidence
    d["log_subs"] = np.log10(d.subscribers.clip(lower=1))
    d["log_len"] = dur
    d["len_change"] = d.log_len - d.len_usual
    s = d.title
    d["title_len"] = s.str.len()
    d["question"] = s.str.contains(r"\?").astype(int)
    d["digits"] = s.str.contains(r"\d").astype(int)
    d["hashtags"] = s.str.count("#")
    d["caps"] = s.map(lambda x: sum(c.isupper() for c in x) / max(1, len(x)))
    d["hour"] = d.t0 % 1 * 24
    return d


POST = ["log_subs", "log_len", "category", "title_len", "question", "digits",
        "hashtags", "caps", "hour"]
HISTORY = ["usual", "spread", "last", "similar", "gap", "trend", "len_change", "n_history"]
