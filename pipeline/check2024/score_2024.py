"""Does the YouNiverse model still beat the own average on 2024 posts with true timing?

The 2024 set (Gustav Sloth, CC BY 4.0, zenodo.org/records/14602718) records views over time, so
every feature uses only readings taken before the post. The model never trains on it. The set has no weekly channel
totals and little history per topic, so this uses the six features both sets share.
Run rolling2024.py first to build the rows.
"""
import json
import sys
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import DATA, RESULTS                       # noqa: E402
from evaluate import score                             # noqa: E402
from features import TEST                              # noqa: E402
from model import Model                                # noqa: E402


SHARED = ["spread", "last_vs", "trend", "n_history", "usual_len", "usual_vs_subs"]


def main():
    x = pd.read_pickle(DATA / "rows.pkl")
    model = Model(SHARED).fit(x[(x.cut < TEST) & (x.category != "News & Politics")])
    d = pd.read_pickle(DATA / "rows_2024.pkl")
    d = d[d.category != 25].sort_values("t0").drop_duplicates("channel_title")
    d["last_vs"], d["usual_vs_subs"] = d["last"] - d.usual, d.usual - d.log_subs
    d["usual_len"] = d.len_usual
    d[["mid", "lo", "hi"]] = model.predict(d)
    out = score(d)
    json.dump(out, open(RESULTS / "check_2024.json", "w"), indent=1)
    print(out)


if __name__ == "__main__":
    main()
