"""Download the parts of YouNiverse we use and keep only the needed columns.

YouNiverse: Ribeiro and West, 2021, CC BY 4.0, https://github.com/epfl-dlab/YouNiverse.
Copy used: https://huggingface.co/datasets/matcav/youniverse at the revision below.

Keeps every channel in 40 evenly spaced files, plus every channel in all 730 files whose
titles suggest an Indian audience. Re-running continues an interrupted download.
"""
import time
import urllib.error
import urllib.request
from concurrent.futures import ProcessPoolExecutor

import pandas as pd
import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.parquet as pq

from common import DATA, INDIAN
from topics import language

BASE = ("https://huggingface.co/datasets/matcav/youniverse/resolve/"
        "d63357e8aaceeeac5676c46bb5ebdb13dca6bac4/")
SHARDS, WEEKLY = 730, 19
COLUMNS = ["categories", "channel_id", "crawl_date", "duration", "title", "upload_date", "view_count"]
RAW = DATA / "raw"


def download(name, columns):
    tmp = RAW / (name.replace("/", "_") + ".tmp")
    for _ in range(12):
        try:
            urllib.request.urlretrieve(BASE + name, tmp)
            table = pq.read_table(tmp, columns=columns)
            tmp.unlink()
            return table
        except urllib.error.HTTPError as e:
            time.sleep(60 if e.code == 429 else 10)      # the host limits request rates
        except OSError:
            time.sleep(10)
    raise RuntimeError(f"could not download {name}")


def posts(i):
    out = RAW / f"posts_{i:03d}.pkl"
    if out.exists():
        return
    d = download(f"yt_metadata_en/data-{i:05d}-of-{SHARDS:05d}.parquet", COLUMNS).to_pandas()
    d = d[(d.upload_date >= "2018-07-01") & (d.view_count > 0)]
    if i % 18 != 5:              # not one of the 40 files kept whole
        seen = d[d.upload_date < "2019-08-01"].sort_values("upload_date").groupby("channel_id").tail(20)
        titles = seen.groupby("channel_id").title.apply(list)
        keep = [c for c, t in titles.items() if len(t) >= 5 and language(t) in INDIAN]
        d = d[d.channel_id.isin(keep)]
    d = d.assign(upload_date=pd.to_datetime(d.upload_date),
                 crawl_date=pd.to_datetime(d.crawl_date, format="mixed"))
    d.to_pickle(out)


def weekly(i, channels):
    out = RAW / f"weekly_{i:02d}.pkl"
    if out.exists():
        return
    t = download(f"df_timeseries_en/data-{i:05d}-of-{WEEKLY:05d}.parquet",
                 ["channel", "datetime", "views", "subs"])
    t = t.filter(pc.is_in(t["channel"], pa.array(channels))).to_pandas()
    t["week"] = pd.to_datetime(t.datetime.astype(str).str[:10])
    t["subs"], t["views"] = pd.to_numeric(t.subs, errors="coerce"), pd.to_numeric(t["views"], errors="coerce")
    t.loc[t.week >= "2018-06-01", ["channel", "week", "subs", "views"]].to_pickle(out)


def main():
    RAW.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(3) as pool:
        list(pool.map(posts, range(SHARDS)))
    d = pd.concat([pd.read_pickle(f) for f in sorted(RAW.glob("posts_*.pkl"))], ignore_index=True)
    d.to_pickle(DATA / "posts.pkl")
    ids = list(d.channel_id.unique())
    with ProcessPoolExecutor(3) as pool:
        list(pool.map(weekly, range(WEEKLY), [ids] * WEEKLY))
    w = pd.concat([pd.read_pickle(f) for f in sorted(RAW.glob("weekly_*.pkl"))], ignore_index=True)
    w.to_pickle(DATA / "weekly.pkl")
    print(len(d), "posts,", len(ids), "channels,", w.channel.nunique(), "with weekly follower counts")


if __name__ == "__main__":
    main()
