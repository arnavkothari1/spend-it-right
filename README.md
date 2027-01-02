# Spend It Right

A manager types a goal and a budget. The planner answers with a one-page plan: which
creators to pay, how much, how many views to count on, what was given up and what would prove it wrong.
The manager pushes back in plain words and approves.

The planner keeps your goal, changes and approval in your browser's local storage so a reload does not lose
them. Start over erases them. What you type is sent to a chat model on Cloudflare to be understood, with the
plan's figures; the buttons are not. Without the model (`HOME` in `app/colleague.js` left empty, as in
`preview.html`) nothing you type leaves the browser.

Names are removed and creators are numbered,
but someone with the source data could match the figures back to channels.

Prototype for EnCode 2027. Planner: https://arnavkothari1.github.io/spend-it-right/
Report: [report/report.pdf](report/report.pdf). Video: [report/video.mp4](report/video.mp4).
Results are in [RESULTS.md](RESULTS.md); how it works is in [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md).

## The chat model
`server/worker.js` is a Cloudflare Worker with a Workers AI binding named `AI`, on the free plan (a daily
allowance, then errors and no charge). Put its address in `HOME`. It only answers pages on the addresses
listed in it.

To limit how fast one address can use up the allowance, the worker has to be deployed again with Wrangler
(4.36.0 or later), because the dashboard does not show rate limit bindings. From `server/`, run
`npx wrangler@latest login` once, then `npx wrangler@latest deploy`. `server/wrangler.toml` holds both
bindings (`AI`, and `LIMIT` at 10 messages a minute) and replaces the settings made in the dashboard, so check
that its `name` matches the worker's. Without `LIMIT` the worker answers everyone, as before. The limit is
counted per Cloudflare location and is approximate: it slows a flood but does not cap a day's use.

## Run the app
Double-click `preview.html`, a one-file copy made by `python pipeline/bundle.py`. It leaves out the
second reader, which is too large for one file, so it understands fewer replies.

To run it from source, which needs only Python:

    python -m http.server 8000 -d app

Open http://localhost:8000.

## Reproduce the results
Python 3.11 or later, and Node 18 or later for the app's tests. Run these in order:

    pip install -r requirements.txt
    python pipeline/fetch.py        # downloads part of YouNiverse into data/; can be resumed
    python pipeline/features.py     # one row per creator and planning date
    python pipeline/evaluate.py     # checks 1 and 3, during development
    python pipeline/fetch_new.py    # downloads creators the model has never met
    python pipeline/final_test.py   # the final test, run once
    python pipeline/llm_guess.py    # check 2: runs a 4-billion-parameter model on the CPU
    python pipeline/plan_test.py    # check 4
    python pipeline/july_check.py   # how creators should be valued, using July only
    python pipeline/audit.py
    python pipeline/trends.py
    python pipeline/export.py       # writes app/creators.json
    python pipeline/replies/train.py  # trains the second reader; writes app/model/heads.json
    python pipeline/bundle.py       # writes preview.html
    node --test tests/*.test.mjs

On 1 January 2027 we ran these steps from a fresh copy of this repository, and every results file and
creator figure came out the same. We reused downloads we already had, and did not repeat `llm_guess.py`,
`replies/train.py` or the second dataset. After the downloads, the steps we ran took about nine minutes.

For the second dataset, put `videos.pkl` from
[Zenodo record 14602718](https://zenodo.org/records/14602718) in `data/`, then run
`pipeline/check2024/rolling2024.py` and `pipeline/check2024/score_2024.py`.

`report/build.py` makes the PDF report from the saved results, and `report/film.py` films the video.
Both need Playwright and Chrome; the video also needs ffmpeg and a voice
model (see the top of `report/film.py`).

`data/` is ignored by git. `export.py` writes `data/private_names.json`, which links numbers
to real creators, and `data/private_seed.txt`, which sets the numbering. Never publish either.
A rebuild on another computer therefore numbers creators differently.

## Data credits
- YouNiverse, Manoel Horta Ribeiro and Robert West, 2021, CC BY 4.0. We use a subset.
- YouTube Videos With View Count Time Series, Gustav Sloth, CC BY 4.0.
- Qwen3-4B, Apache 2.0, is the language-model baseline. It also wrote the replies we tested the planner on.
- Kokoro-82M, Apache 2.0, reads the video's narration.
- bge-small-en-v1.5 and onnxruntime-web, both MIT, run the second reader. See `app/model/README.md`.

Licence texts for the third-party files in `app/model/` are in [THIRD_PARTY_LICENSES](THIRD_PARTY_LICENSES).
