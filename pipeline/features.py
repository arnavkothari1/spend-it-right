"""One row per creator and planning date: what a manager could know before hiring them.

The question is the planner's question: on the first of the month, how will this creator's next
post on a given topic do? So nothing about that post is used except its topic: no title, no
length, no posting day.

Follower counts and channel totals come from weekly snapshots dated before the planning date.
View counts of single posts were read once, in October and November 2019. That is after the
posts went live, so earlier posts' counts include some later views (see RESULTS.md).
"""
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import pandas as pd

from common import DATA
from topics import language, topics

MAX_HISTORY, MIN_HISTORY, TOPIC_WINDOW = 10, 5, 20
CUTS = [f"2019-{m:02d}-01" for m in range(1, 9)]       # train on January to July, test on August
TEST = "2019-08-01"
END = "2019-09-01"                                    # posts from this day on are not used
FEATURES = ["usual", "spread", "last_vs", "trend", "older_vs", "n_history", "usual_len", "pace", "quiet_days",
            "topic_vs", "topic_share", "topic_n", "usual_vs_subs", "follower_growth", "momentum"]


def days(x):
    return x / np.timedelta64(1, "D")


def creator(when, y, length, tags, weeks, subs, views, date):
    """What is known about a creator on `date`, from posts and weekly snapshots before it."""
    v, u = y[-MAX_HISTORY:], y[-MAX_HISTORY:].mean()
    k = np.searchsorted(weeks, date) - 1               # last snapshot before the planning date
    ago = lambda s, n: s[max(k - n, 0)]
    month, before = views[k] - ago(views, 4), (ago(views, 4) - ago(views, 16)) / 3
    return {"usual": u, "spread": v.std(), "last_vs": v[-1] - u, "trend": v[-3:].mean() - u,
            "older_vs": y[-TOPIC_WINDOW:].mean() - u, "n_history": len(v),
            "usual_len": length[-MAX_HISTORY:].mean(), "pace": np.log10(1 + days(date - when[-len(v)]) / len(v)),
            "quiet_days": np.log10(1 + days(date - when[-1])),
            "usual_vs_subs": u - np.log10(subs[k]), "subs": subs[k],
            "follower_growth": np.log10(subs[k] / max(ago(subs, 13), 1)),
            "momentum": np.log10(month / before) if k >= 16 and month > 0 and before > 0 else np.nan}


def on_topic(y, tags, topic, usual):
    """How the creator's recent posts on one topic did against their usual."""
    y, tags = y[-TOPIC_WINDOW:], tags[-TOPIC_WINDOW:]
    hit = np.array([topic in t for t in tags])
    return {"topic_vs": y[hit].mean() - usual if hit.any() else np.nan,
            "topic_share": hit.mean(), "topic_n": int(hit.sum())}


def load():
    d = pd.read_pickle(DATA / "posts.pkl")
    d = d.sort_values(["channel_id", "upload_date"], kind="stable").reset_index(drop=True)
    d["y"] = np.log10(d.view_count)
    d["log_len"] = np.log10(d.duration.clip(lower=1))
    d["title"] = d.title.fillna("").astype(str)
    w = pd.read_pickle(DATA / "weekly.pkl").dropna().sort_values("week")
    return d, w[w.subs >= 1]


def by_channel(w):
    return {c: (g.week.values, g.subs.values, g["views"].values) for c, g in w.groupby("channel")}


def _rows(args):
    group, weekly = args
    out, ends = [], [*CUTS[1:], END]
    for ch, g in group:
        t, y, L, T, C = (g[c].values for c in ("upload_date", "y", "log_len", "title", "categories"))
        first = max(0, np.searchsorted(t, np.datetime64(CUTS[0])) - TOPIC_WINDOW)
        tags = [topics(a, c) if i >= first and t[i] < np.datetime64(ends[-1]) else [] for i, (a, c) in enumerate(zip(T, C))]
        for cut, end in zip(CUTS, ends):
            now, i = np.datetime64(cut), np.searchsorted(t, np.datetime64(cut))
            if i < MIN_HISTORY or i >= len(t) or t[i] >= np.datetime64(end) or weekly[ch][0][0] >= now:
                continue
            past = slice(max(0, i - TOPIC_WINDOW), i)
            known = creator(t[past], y[past], L[past], tags[past], *weekly[ch], now)
            # a post on several topics counts under the one this creator covers most
            options = {k: on_topic(y[past], tags[past], k, known["usual"]) for k in tags[i]} or {"any": on_topic(y[past], tags[past], "any", known["usual"])}
            topic = max(options, key=lambda k: options[k]["topic_share"])
            out.append({"channel": ch, "cut": cut, "category": C[i], "topic": topic, "y": y[i],
                        "language": language(list(T[past])), "age": days(g.crawl_date.values[i] - t[i]),
                        "past": [(a, s, v) for a, s, v in zip(T[past][-MAX_HISTORY:], tags[past][-MAX_HISTORY:], y[past][-MAX_HISTORY:])],
                        **known, **options[topic]})
    return out


def build(workers=4):
    d, w = load()
    weekly = by_channel(w)
    groups = [x for x in d.groupby("channel_id") if x[0] in weekly]
    parts = [groups[i::workers * 4] for i in range(workers * 4)]
    with ProcessPoolExecutor(workers) as pool:
        rows = [r for part in pool.map(_rows, [(p, {c: weekly[c] for c, _ in p}) for p in parts]) for r in part]
    x = pd.DataFrame(rows).sort_values(["cut", "channel"]).reset_index(drop=True)
    x.to_pickle(DATA / "rows.pkl")
    print(x.groupby("cut").size().to_dict())


if __name__ == "__main__":
    build()
