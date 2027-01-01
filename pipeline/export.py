"""Score creators as of 1 August 2019 and write the file the app reads, with names removed."""
import json
import secrets
from collections import Counter

import numpy as np
import pandas as pd

from audit import checks, level_bands, weekly_flags
from common import DATA, INDIAN, RESULTS, ROOT
from features import MIN_HISTORY, TEST, TOPIC_WINDOW, by_channel, creator, load, on_topic
from model import Model
from prices import price
from topics import language, topics

OTHERS = 1200            # creators without an Indian audience, drawn at random, for goals abroad


def two_figures(x):
    """Round to make matching a follower count to a channel harder. It does not prevent it."""
    k = 10 ** (int(np.floor(np.log10(x))) - 1)
    return int(round(x / k) * k)


def private_order(channels):
    """Number creators in an order nobody else can regenerate: the seed stays in data/."""
    path = DATA / "private_seed.txt"
    if not path.exists():
        path.write_text(str(secrets.randbits(128)))
    return np.random.default_rng(int(path.read_text())).permutation(channels)


def planned(ch, g, week):
    """One possible next post per topic the creator covers, described as in training."""
    g = g.tail(TOPIC_WINDOW)
    tags = [[t for t in topics(a, c) if t != "news"] for a, c in zip(g.title, g.categories)]
    n = Counter(t for ts in tags for t in ts)
    share = {t: round(k / len(g), 2) for t, k in n.items() if k / len(g) >= 0.2}
    known = creator(g.upload_date.values, g.y.values, g.log_len.values, tags, *week, np.datetime64(TEST))
    rows = [{"channel": ch, "topic": t, **known, **on_topic(g.y.values, tags, t, known["usual"])} for t in share]
    return rows, share, language(list(g.title))


def main():
    today = pd.Timestamp(TEST)
    d, w = load()
    past = d[d.upload_date < today]
    recent = past.groupby("channel_id").upload_date.max()
    active = set(recent[recent >= today - pd.Timedelta(days=45)].index)
    subs = w[w.week < today].groupby("channel").subs.last()
    x = pd.read_pickle(DATA / "rows.pkl")
    x = x[(x.cut < TEST) & (x.category != "News & Politics")]
    weekly = by_channel(w[w.week < today])
    flags, bands = weekly_flags(w, TEST), level_bands(x)

    rows, info = [], {}
    for ch, g in past.groupby("channel_id"):
        if ch not in active or len(g) < MIN_HISTORY or subs.get(ch, 0) < 1000:
            continue
        if (g.categories.tail(20) == "News & Politics").mean() > 0.3:
            continue
        r, share, lang = planned(ch, g, weekly[ch])
        if r and lang != "other script":
            rows += r
            info[ch] = (share, lang)
    r = np.random.default_rng(20190801)
    others = [c for c, i in info.items() if i[1] not in INDIAN]
    drop = set(r.permutation(others)[OTHERS:])
    order = private_order([c for c in info if c not in drop])

    q = pd.DataFrame(rows)
    q[["mid", "lo", "hi"]] = Model().fit(x).predict(q)
    by = dict(list(q.groupby("channel")))
    f2, creators, secret = (lambda v: round(float(v), 2)), [], {}
    for i, ch in enumerate(order, 1):
        a, (share, lang) = by[ch], info[ch]
        one, s = a.iloc[0], two_figures(subs[ch])
        creators.append({
            "id": f"{i:04d}", "followers": s, "lang": lang, "usual": f2(one.usual), "n": int(one.n_history),
            "price": int(price(s, 10 ** one.usual)), "share": share,
            "next": {z.topic: [f2(z.mid), f2(z.lo), f2(z.hi)] for z in a.itertuples()},
            "check": checks(flags.loc[ch] if ch in flags.index else None, one.usual_vs_subs, bands)})
        secret[f"{i:04d}"] = ch
    read = lambda n: json.load(open(RESULTS / n))
    trends = read("trends.json")
    (ROOT / "app").mkdir(exist_ok=True)
    json.dump({"today": TEST, "creators": creators, "test": read("final_test.json")["new_creators"]["all"],
               "trend_kept": trends["share_kept"], "trends": {t: [v["word"], v["forecast"]] for t, v in trends["now"].items()}},
              open(ROOT / "app/creators.json", "w"), separators=(",", ":"))
    json.dump(secret, open(DATA / "private_names.json", "w"))
    print(len(creators), "creators;", Counter(c["lang"] for c in creators))
    print("flagged:", sum(bool(c["check"]) for c in creators), Counter(f[0] for c in creators for f in c["check"]))


if __name__ == "__main__":
    main()
