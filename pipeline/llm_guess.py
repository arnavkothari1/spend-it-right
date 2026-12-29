"""Check 2: ask an open language model to guess views from the information our model sees.

Run evaluate.py first. Scores the August post of 300 creators drawn at random. Guesses are
saved as they arrive, so an interrupted run continues where it stopped.
"""
import json
import re

import numpy as np
import pandas as pd

from common import DATA, RESULTS
from evaluate import interval

MODEL, SAMPLE = "Qwen/Qwen3-4B", 300


def prompt(r):
    past = "\n".join(f"- {'/'.join(tags) or 'other'}, {t[:80]}: {10 ** v:,.0f}" for t, tags, v in r.past)
    grown = f"{100 * (10 ** r.follower_growth - 1):+.0f}%"
    return (f"Guess how many views a YouTube creator's next video will have about three months after posting.\n\n"
            f"Subscribers: {r.subs:,.0f} ({grown} in three months).\n"
            f"Days since the last video: {10 ** r.quiet_days - 1:.0f}.\n"
            f"Their latest videos, oldest first, as topic, title and views:\n{past}\n\n"
            f"The next video will be about: {r.topic}.\n\n"
            f"Reply with one whole number and nothing else.")


def guess(rows, path):
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer
    tok = AutoTokenizer.from_pretrained(MODEL)
    lm = AutoModelForCausalLM.from_pretrained(MODEL, dtype=torch.bfloat16)
    done = json.load(open(path)) if path.exists() else {}
    for r in rows.itertuples():
        if r.channel in done:
            continue
        text = tok.apply_chat_template([{"role": "user", "content": prompt(r)}], tokenize=False,
                                       add_generation_prompt=True, enable_thinking=False)
        x = tok(text, return_tensors="pt")
        with torch.inference_mode():
            y = lm.generate(**x, max_new_tokens=14, do_sample=False)
        done[r.channel] = tok.decode(y[0, x.input_ids.shape[1]:], skip_special_tokens=True)
        if len(done) % 10 == 0 or len(done) == len(rows):
            json.dump(done, open(path, "w"))
            print(len(done), flush=True)
    return done


def number(s):
    m = re.search(r"\d[\d,]*", s)
    return max(float(m.group().replace(",", "")), 1) if m else np.nan


def main():
    t = pd.read_pickle(DATA / "test_predictions.pkl").sample(SAMPLE, random_state=1)
    said = guess(t, DATA / "llm_guesses.json")           # keyed by channel, so it stays private
    g = np.log10(t.channel.map(said).map(number))
    unread = int(g.isna().sum())
    g = g.fillna(t.usual)                                # an unreadable answer counts as "the usual"
    err = {"model": (t.mid - t.y).abs(), "own_average": (t.usual - t.y).abs(), "language_model": (g - t.y).abs()}
    gain = err["language_model"] - err["model"]
    out = {"language_model_name": MODEL, "creators": len(t), "unreadable_answers": unread,
           **{k + "_mae": round(float(v.mean()), 4) for k, v in err.items()},
           "gain_over_language_model": round(float(gain.mean()), 4), "gain_95": interval(gain)}
    print(out)
    json.dump(out, open(RESULTS / "llm_guess.json", "w"), indent=1)


if __name__ == "__main__":
    main()
