"""Trend Scout: is a topic beating its creators' usual views, and does that carry forward?

A topic's level in a four-week block is the average, over creators, of how far their posts on
it landed from their own usual, compared with other topics in the same weeks. A rise is that
level minus the average of the three blocks before. The forecast is the share of past rises
that was still there four weeks later.
"""
import json

import numpy as np
import pandas as pd

from common import DATA, RESULTS
from features import MIN_HISTORY, load
from topics import topics

BLOCK, MIN_CREATORS = 28, 40


def levels(until, start="2018-09-01"):
    d, _ = load()
    d = d[(d.upload_date < until) & (d.categories != "News & Politics")]
    usual = d.groupby("channel_id").y.transform(lambda s: s.shift().rolling(10, min_periods=MIN_HISTORY).mean())
    d = d.assign(extra=(d.y - usual).clip(-1.5, 1.5)).dropna(subset=["extra"])
    d["block"] = -(((pd.Timestamp(until) - d.upload_date).dt.days - 1) // BLOCK)      # 0 is the most recent
    d = d[d.upload_date >= start]
    d["topic"] = [topics(t, c) for t, c in zip(d.title, d.categories)]
    e = d.explode("topic").dropna(subset=["topic"])
    c = e.groupby(["topic", "block", "channel_id"]).extra.mean().groupby(["topic", "block"]).agg(["mean", "size"])
    p = c["mean"].where(c["size"] >= MIN_CREATORS).unstack("topic")
    return p.sub(p.mean(axis=1), axis=0)


def carry(p):
    """Rises, and how much of each was left one block later."""
    before = p.shift().rolling(3).mean()
    x = pd.concat([(p - before).stack().rename("rise"), (p.shift(-1) - before).stack().rename("left")], axis=1)
    return x.dropna().reset_index()


def main():
    p = levels("2019-08-01")
    x = carry(p)
    blocks = sorted(x.block.unique())
    r = np.random.default_rng(0)
    share = lambda z: float((z.rise * z.left).sum() / (z.rise ** 2).sum())
    by = {b: g for b, g in x.groupby("block")}
    boot = [share(pd.concat([by[b] for b in r.choice(blocks, len(blocks))])) for _ in range(1000)]
    keep = share(x)
    now = (p - p.shift().rolling(3).mean()).iloc[-1]
    edge = x.rise.abs().quantile(0.7)                       # only unusually large moves get a label
    out = {"topic_blocks": len(x), "share_kept": round(keep, 2),
           "share_kept_95": [round(float(v), 2) for v in np.percentile(boot, [2.5, 97.5])],
           "same_direction": round(float((np.sign(x.rise) == np.sign(x.left))[x.rise.abs() >= edge].mean()), 2),
           "now": {t: {"word": "growing" if v >= edge else "cooling" if v <= -edge else "steady",
                       "rise": round(float(v), 3), "forecast": round(float(keep * v), 3)}
                   for t, v in now.dropna().items()}}
    json.dump(out, open(RESULTS / "trends.json", "w"), indent=1)
    print(json.dumps(out))


if __name__ == "__main__":
    main()
