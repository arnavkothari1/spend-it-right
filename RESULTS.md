# Results

31 December 2026. Error is the mean absolute error in log10 views; lower is better.

## The final test
`pipeline/final_test.py` was committed (c6050ac) before any of these results existed, and run once.
The model is unchanged from the development version below.

| Test | Creators | Our error | Own recent average | Reduction | Inside the 80% range |
|---|---|---|---|---|---|
| Creators never met before, first August post | 4,279 | 0.344 | 0.373 | 8% | 81% |
| Known creators, first September post | 8,209 | 0.371 | 0.403 | 8% | 78% |
| of which, titles suggest an Indian audience | 3,599 | 0.406 | 0.436 | 7% | 78% |

- **The gain is confirmed on both:** 95% intervals 0.025 to 0.033 and 0.028 to 0.035.
- The new creators are mostly not Indian, because every channel with Indian titles was already in use.
- September posts were counted typically 64 days after they went live, August ones 95.

Views bought on the new creators, as our plan divided by the other plan (400 trials, 95% intervals):

| Simulated price follows | Against most-followed | Against own average | Against own average, allowing for big hits |
|---|---|---|---|
| Followers | 2.84 (2.00 to 3.51) | 1.04 (0.95 to 1.12) | 1.03 (0.97 to 1.06) |
| Recent views | 1.21 (0.94 to 1.37) | 1.28 (1.04 to 1.48) | 1.03 (0.88 to 1.13) |
| Both (used in the app) | 1.43 (1.07 to 1.70) | 1.15 (0.99 to 1.29) | 0.99 (0.91 to 1.14) |

- **The lead over most-followed creators is not confirmed when prices follow recent views.** It was, narrowly, in development.
- As in development, the plans only tie with own-average plans that allow for big hits.

# Development results
The model was changed after these August scores had been seen.

## Checks 1 and 3: forecasts on later posts
Trained on 56,280 posts from January to July 2019. Tested on each creator's first August post.

| Creators | Number | Our error | Own recent average | Reduction | Inside the 80% range |
|---|---|---|---|---|---|
| All | 8,337 | 0.377 | 0.408 | 8% | 80% |
| Titles suggest an Indian audience | 3,958 | 0.414 | 0.447 | 7% | 78% |
| Others | 4,379 | 0.344 | 0.373 | 8% | 81% |

- The 95% interval for the overall gain is 0.0276 to 0.034.
- Ranges are wide: the top is typically about 15 times the bottom.
- An earlier version also used the post's title and length and cut the error by 12%. A planner does
  not know those in advance, and its large forecast gains did not hold up when used for planning, so we removed them.

## Check 2: against a language model's guess
Qwen/Qwen3-4B got the same kind of history, as text, for 300 creators drawn at random.

| | Error |
|---|---|
| Our model | 0.373 |
| Creator's own average | 0.407 |
| Language model | 0.803 |

- The 95% interval for our gain over it is 0.3616 to 0.5039. Unreadable answers: 0.
- It usually guessed too high. Removing that bias afterwards still leaves its error at 0.546.
- This is one small open model. A larger one might guess better.

## Check 4: views bought with the same budget and prices
400 random trials. Each figure is our plan's views divided by the other plan's, with a 95% interval
from resampling creators. Above 1 is better.

| Simulated price follows | Against most-followed | Against own average | Against own average, allowing for big hits |
|---|---|---|---|
| Followers | 3.82 (2.50 to 4.86) | 1.02 (0.97 to 1.12) | 1.00 (0.97 to 1.06) |
| Recent views | 1.25 (1.03 to 1.47) | 1.38 (1.16 to 1.73) | 1.04 (0.93 to 1.15) |
| Both (used in the app) | 1.57 (1.18 to 1.86) | 1.21 (1.04 to 1.41) | 1.02 (0.90 to 1.15) |

- Our plans beat the most-followed creators under all three price assumptions.
- The win over own-average plans comes from valuing creators by expected views, which allows for
  occasional big hits. Give the own-average plan that same allowance and it ties with ours: **the
  trained model improves forecasts, but has not been shown to improve spending beyond that.**
- July posts alone also favoured that way of valuing creators (`results/july_check.json`).
- The plan's total landed inside its 80% range in 78% to 83% of trials.
- The test covers creators who posted again, on the topic they chose. It does not test topic fit,
  the trend rule or the auditor's rules.

## A second dataset, with exact timing
On 836 creators from late 2024, using only the features both datasets share, the error was
0.417 against 0.419 for own average. The gain's interval, -0.0054 to 0.0095, includes zero, so
**the forecasting gain is not confirmed there**. The range held: 79% landed inside it.

## Trend Scout and Campaign Auditor
- About 27% of a topic's rise is left four weeks later (95% interval 9% to 41%). That is weak,
  so the forecast counts on only that share, and a cooling topic gets one post, not two.
- Creators with an auditor flag are harder to predict: error 0.41 against 0.366. The flags do not
  prove anything improper.

## Fields recorded later than they should be
- **View counts in the main dataset were read once, in October and November 2019**, typically 95 days
  after the test posts. Earlier posts' counts therefore include some views that came after the
  planning date. This affects our model and the own-average baseline alike.
- Follower counts and channel totals are weekly snapshots dated before the planning date.
- All prices are simulated.
- Names are removed and creators are numbered, but someone with the source data
  could match the figures back to channels.

## Understanding the manager
We asked Qwen3-4B to play thirty kinds of manager and write replies to a plan, in six sets of 60. We scored
each set once, by our own reading, then fixed what went wrong. So each set tests the fixes from the one before.

| Outcome | Set 1 | Set 2 | Set 3 | Set 4 | Set 5 | Set 6 |
|---|---|---|---|---|---|---|
| Answered properly | 23 | 27 | 33 | 34 | 33 | 31 |
| Right meaning offered as a button | 6 | 5 | 13 | 11 | 14 | 11 |
| Not followed | 10 | 11 | 7 | 6 | 2 | 9 |
| Misread | 21 | 17 | 7 | 9 | 11 | 9 |

- **About one reply in six is still misread, and that stopped improving after set 3.** In set 6, three of the nine
  misreadings changed the plan. All three were requests to check something, which can no longer change it.
- **Several requests in one message:** we also asked for 24 messages holding two requests each. The model often
  wrote only one, and the planner handled 21 of the 24. In an earlier batch of 23, nearly all asking for a price per
  creator, it acted on none in full. It now treats such a price as a ceiling on each creator.
- **Hinglish is checked only on our own sentences.** The language model could not write usable Hinglish.
- The page says what it changed, a question never changes the plan, a budget change of more than threefold
  is confirmed first, and every change can be undone.
- The replies come from one language model, so real managers may word things differently.
- All 384 scored replies and scores are in `pipeline/replies/unseen.json`. `tests/` holds the cases that must keep working.

With each set, the model also wrote goals. Of 28 for new Indian startups in set 4, the planner matched 18
to a fitting topic, misplaced 1 and asked one question about the other 9.

## Chat model replies
Sixty new messages, written by another language model, sent to the live chat model (gpt-oss-120b) on
2 January 2027 and judged by us: 47 answered properly, 9 offered things the planner cannot do, 4 wrong.
After tightening the instructions and checks, 10 of those 13 were fixed on a re-run. The fixes are not
tested on new messages. The reader scores above are for the rules and the in-browser model alone.
