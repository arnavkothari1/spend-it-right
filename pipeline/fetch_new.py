"""Download creators the model has never met, for the final test.

Takes 41 YouNiverse files not among the 40 kept whole by fetch.py, and drops every channel
that is already in data/posts.pkl. Writes data/new/posts.pkl and data/new/weekly.pkl.
"""
from concurrent.futures import ProcessPoolExecutor

import pandas as pd
import pyarrow as pa
import pyarrow.compute as pc

import fetch
from common import DATA

NEW = DATA / "new"
FILES = [i for i in range(fetch.SHARDS) if i % 18 == 14]


def posts(i):
    out = NEW / f"posts_{i:03d}.pkl"
    if out.exists():
        return
    d = fetch.download(f"yt_metadata_en/data-{i:05d}-of-{fetch.SHARDS:05d}.parquet", fetch.COLUMNS)
    d = d.filter(pc.and_(pc.greater_equal(d["upload_date"].cast(pa.string()), "2018-07-01"), pc.greater(d["view_count"], 0))).to_pandas()
    d.assign(upload_date=pd.to_datetime(d.upload_date), crawl_date=pd.to_datetime(d.crawl_date, format="mixed")).to_pickle(out)


def main():
    NEW.mkdir(parents=True, exist_ok=True)
    fetch.RAW = NEW                                      # keep the first download as it is
    with ProcessPoolExecutor(2) as pool:
        list(pool.map(posts, FILES))
    known = set(pd.read_pickle(DATA / "posts.pkl").channel_id.unique())
    d = pd.concat([pd.read_pickle(NEW / f"posts_{i:03d}.pkl") for i in FILES], ignore_index=True)
    d = d[~d.channel_id.isin(known)]
    d.to_pickle(NEW / "posts.pkl")
    ids = list(d.channel_id.unique())
    with ProcessPoolExecutor(2) as pool:
        list(pool.map(fetch.weekly, range(fetch.WEEKLY), [ids] * fetch.WEEKLY))
    w = pd.concat([pd.read_pickle(NEW / f"weekly_{i:02d}.pkl") for i in range(fetch.WEEKLY)], ignore_index=True)
    w.to_pickle(NEW / "weekly.pkl")
    print(len(d), "posts,", len(ids), "new channels")


if __name__ == "__main__":
    main()
