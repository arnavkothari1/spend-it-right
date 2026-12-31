"""The final test. Run once, after the model was frozen, on posts nobody had looked at.

The model is the published one: same features, same settings, trained on the same January to
July posts. Written down and committed before any of these results were seen:

  A. New creators: channels from 41 files never downloaded before (fetch_new.py), first August post.
  B. New month: the creators we already had, first September post, planned on 1 September.

  Main measure: the cut in mean absolute error, in log10 views, against the creator's own average
  of their last 10 posts. It counts as confirmed only if the 95% interval of the gain is above zero.
  Also reported: how often results land inside the 80% range, and the spending test (plan_test.py)
  on the new creators. Posts must have been counted at least 30 days after they went live.
  News and politics are left out, as before. Whatever comes out is reported.
"""
import json

import pandas as pd

import features
import plan_test
from common import DATA, INDIAN, RESULTS
from evaluate import score
from features import TEST
from model import Model


def rows(folder, cut, end):
    """Build test rows with the training code, for other creators or another month."""
    old = features.DATA, features.CUTS, features.END
    (DATA / "final").mkdir(exist_ok=True)
    d, w = pd.read_pickle(folder / "posts.pkl"), pd.read_pickle(folder / "weekly.pkl")
    d.to_pickle(DATA / "final/posts.pkl"), w.to_pickle(DATA / "final/weekly.pkl")
    features.DATA, features.CUTS, features.END = DATA / "final", [cut], end
    try:
        features.build()
    finally:
        features.DATA, features.CUTS, features.END = old
    x = pd.read_pickle(DATA / "final/rows.pkl")
    return x[(x.category != "News & Politics") & (x.age >= 30)].copy()


def main():
    train = pd.read_pickle(DATA / "rows.pkl")
    train = train[(train.category != "News & Politics") & (train.cut < TEST)]
    model, out = Model().fit(train), {"train_rows": len(train)}
    for name, args in {"new_creators": (DATA / "new", TEST, "2019-09-01"),
                       "new_month": (DATA, "2019-09-01", "2019-10-01")}.items():
        x = rows(*args)
        x[["mid", "lo", "hi"]] = model.predict(x)
        out[name] = {"days_until_counted": round(float(x.age.median())), "all": score(x)}
        india = x.language.isin(INDIAN)
        if name == "new_month":
            out[name] |= {"indian_audience": score(x[india]), "others": score(x[~india])}
        else:
            assert not set(x.channel) & set(train.channel)
            x.to_pickle(DATA / "final/test_predictions.pkl")
    json.dump(out, open(RESULTS / "final_test.json", "w"), indent=1)
    print(json.dumps(out, indent=1))
    plan_test.DATA, plan_test.OUT = DATA / "final", RESULTS / "final_plan_test.json"
    plan_test.main()


if __name__ == "__main__":
    main()
