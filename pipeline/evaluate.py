"""Checks 1 and 3: train on January to July posts, test on each creator's first August post."""
import json

import numpy as np
import pandas as pd

from common import DATA, INDIAN, RESULTS
from features import TEST
from model import Model


def interval(x, n=2000):
    """95% interval for a mean, resampling creators (one row each)."""
    r, x = np.random.default_rng(0), np.asarray(x)
    return [round(float(v), 4) for v in np.percentile([r.choice(x, len(x)).mean() for _ in range(n)], [2.5, 97.5])]


def score(d):
    m, u = (d.mid - d.y).abs(), (d.usual - d.y).abs()
    return {"creators": len(d), "model_mae": round(float(m.mean()), 4),
            "own_average_mae": round(float(u.mean()), 4),
            "error_cut": round(float(1 - m.mean() / u.mean()), 3),
            "gain": round(float((u - m).mean()), 4), "gain_95": interval(u - m),
            "inside_80": round(float(d.y.between(d.lo, d.hi).mean()), 3),
            "typical_range_times": round(float((10 ** (d.hi - d.lo)).median()), 1)}


def main():
    x = pd.read_pickle(DATA / "rows.pkl")
    x = x[x.category != "News & Politics"]
    train, test = x[x.cut < TEST], x[x.cut == TEST].copy()
    test[["mid", "lo", "hi"]] = Model().fit(train).predict(test)
    test.to_pickle(DATA / "test_predictions.pkl")
    india = test[test.language.isin(INDIAN)]
    followers = np.polyval(np.polyfit(np.log10(train.subs), train.y, 1), np.log10(test.subs))
    out = {"train_rows": len(train), "days_until_counted": round(float(test.age.median())),
           "all": score(test), "indian_audience": score(india), "others": score(test.drop(india.index)),
           "followers_only_mae": round(float(np.abs(followers - test.y).mean()), 4)}
    RESULTS.mkdir(exist_ok=True)
    json.dump(out, open(RESULTS / "evaluation.json", "w"), indent=1)
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
