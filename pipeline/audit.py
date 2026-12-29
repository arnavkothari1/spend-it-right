"""Campaign Auditor: patterns in a creator's public numbers that deserve a check before paying."""
import numpy as np
import pandas as pd

from common import DATA

WEEKS = 26


def weekly_flags(w, today):
    """Follower and view movements in the half year before `today`, one row per channel."""
    today = pd.Timestamp(today)
    w = w[(w.week < today) & (w.week >= today - pd.Timedelta(weeks=WEEKS + 1))].dropna()
    out = {}
    for ch, g in w.groupby("channel"):
        s, v = g.subs.values, g["views"].values
        if len(s) < 8 or s.min() < 1:
            continue
        ds, dv = np.diff(s) / s[:-1], np.diff(v)
        usual_gain, usual_views = np.median(np.abs(ds)), max(np.median(dv), 1)
        # a follower jump far beyond their norm, in a week when viewing did not rise with it
        jump = (ds > 0.05) & (ds > 8 * usual_gain) & (dv < 1.5 * usual_views)
        out[ch] = {"drop": int((ds < -0.02).sum()), "jump": int(jump.sum()),
                   "purge": int((dv < -0.1 * usual_views).sum())}
    return pd.DataFrame.from_dict(out, orient="index", columns=["drop", "jump", "purge"])


def level_bands(rows):
    """Views per follower outside these limits are unusual for creators in this data."""
    return rows.usual_vs_subs.quantile([0.05, 0.98]).values


def checks(flags, ratio, bands):
    f = [[k, int(flags[k])] for k in ("drop", "jump", "purge") if flags is not None and flags[k]]
    if ratio < bands[0]:
        f.append(["quiet", 0])
    if ratio > bands[1]:
        f.append(["hot", 0])
    return f


def main():
    """How often each check fires, and whether flagged creators are harder to predict."""
    d = pd.read_pickle(DATA / "test_predictions.pkl")
    flags = weekly_flags(pd.read_pickle(DATA / "weekly.pkl"), "2019-08-01")
    bands = level_bands(d)
    d["check"] = [checks(flags.loc[c] if c in flags.index else None, r, bands) for c, r in zip(d.channel, d.usual_vs_subs)]
    d["err"], d["below"] = (d.mid - d.y).abs(), d.y < d.lo
    rows = {"none": d[d.check.map(len) == 0], "any": d[d.check.map(len) > 0]}
    for k in ("drop", "jump", "purge", "quiet", "hot"):
        rows[k] = d[[any(f[0] == k for f in c) for c in d.check]]
    out = {k: {"creators": len(g), "error": round(float(g.err.mean()), 3), "below_range": round(float(g.below.mean()), 3)}
           for k, g in rows.items() if len(g)}
    import json
    from common import RESULTS
    json.dump(out, open(RESULTS / "audit.json", "w"), indent=1)
    print(out)


if __name__ == "__main__":
    main()
