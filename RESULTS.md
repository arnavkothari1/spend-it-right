# Results so far

25 December 2026. Error is the mean absolute error in log10 views; lower is better.
These are development results: the model was changed after August scores had been seen, so this
is not an untouched final test.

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
| Followers | 3.82 (2.47 to 4.77) | 1.02 (0.98 to 1.12) | 1.00 (0.96 to 1.08) |
| Recent views | 1.25 (1.01 to 1.47) | 1.38 (1.18 to 1.74) | 1.04 (0.91 to 1.16) |
| Both (used in the app) | 1.57 (1.12 to 1.83) | 1.21 (1.04 to 1.46) | 1.02 (0.90 to 1.15) |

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
  so trends only limit second posts.
- Creators with an auditor flag are harder to predict: error 0.41 against 0.366. The flags do not
  prove anything improper.

## Fields recorded later than they should be
- **View counts in the main dataset were read once, in October and November 2019**, typically 95 days
  after the test posts. Earlier posts' counts therefore include some views that came after the
  planning date. This affects our model and the own-average baseline alike.
- Follower counts and channel totals are weekly snapshots dated before the planning date.
- All prices are simulated.

## Understanding the manager
We asked Qwen3-4B to play ten kinds of manager and write replies to a plan. We scored each set once,
by our own reading, then fixed what went wrong. So the second set tests the fixes from the first.

| Outcome | First 60 | Next 60 |
|---|---|---|
| Answered properly | 23 | 27 |
| Right meaning offered as a button | 6 | 5 |
| Not followed | 10 | 11 |
| Misread | 21 | 17 |

About one reply in four was still misread. We have since fixed most of those too, but have not scored a new set,
so expect more misreadings. That is why the page says what it changed, a question never changes the plan,
a budget change of more than threefold is confirmed first, and every change can be undone.
All 120 replies and scores are in `pipeline/replies/unseen.json`. `tests/` holds the cases that must keep working.

The same model wrote 53 goals with unusual or everyday products. The planner matched 24 to a fitting topic,
misplaced 4 and asked one question about the other 25. We then added the missing products.
