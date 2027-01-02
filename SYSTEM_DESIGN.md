# System design

## From sentence to plan
A typed message first goes to a **chat model** (gpt-oss-120b on Cloudflare, `server/worker.js`) with the
plan's figures. It returns the changes or sums wanted, as fixed commands, and a short answer. The page
(`app/colleague.js`) reads the commands with the rules below, does every sum itself, and throws away figures
that are in neither the message nor the plan, claims to have acted and offers the planner cannot keep. The
checks can't tell whether a real figure is used in the right sentence. Buttons and short questions our sums
answer exactly skip the model. If it fails, the rules answer.

1. **Goal reader** (`app/reader.js`) turns the manager's words into a brief: budget, topics,
   language, caution. It uses rules, so it never invents a figure. It asks when the budget is missing, too small or given in dollars.
   A message is cut where a new request begins, so each part is carried out. Whatever was not acted on is
   named. Common Hinglish is first put into plain English (`app/hinglish.js`).
   When the rules can't place a sentence, a **second reader** (`app/understand.js`) turns it into numbers
   with a small open sentence model, which writes no text, and picks the likeliest meanings (or, for an
   unfamiliar product, topics) with two classifiers we trained.
   It runs in the browser. It answers a question it is sure of, saying how it took it, and otherwise
   offers three meanings as buttons. It never changes the plan or sets a figure by itself.
2. **Influencer Intel** (`pipeline/features.py`, `model.py`) forecasts a creator's next post on a
   topic, with an 80% range. This is the model we trained.
3. **Trend Scout** (`pipeline/trends.py`) says whether a topic is growing, steady or cooling.
4. **Campaign Auditor** (`pipeline/audit.py`) looks for patterns to check before paying.
5. **Settling and spending** (`app/engine.js`) combines them, splits the budget and writes the
   reasons from the figures.
6. **The page** (`app/app.js`) shows the plan and takes push-back, undo and approval. The headline reads
   "Count on at least X views (a 9 in 10 chance). The middle estimate is Y.", where X is the 10th percentile
   of the simulated total, rounded down, and Y its median. The detail sits under "How sure, and why".
   Doubts such as "should I wait?" or "why this creator?" are answered from the plan's own figures, and
   may offer a smaller first round.
7. **Saved state** (`app/saved.js`) keeps the goal, changes and approval in the browser's local storage.
   Stored values are checked before use, and an approval lapses if the creators or prices no longer match.

Steps 2 to 4 run ahead of time and write `app/creators.json`. The rest runs in the browser, so a
change made by button is answered at once. The only server is the Worker that calls the chat model, and the
planner works without it.

## The forecast
- **What it predicts:** how far the next post lands from the creator's "usual", which is the average
  of their last 10 posts in log views. Three boosted-tree models give the middle and both ends of the range.
- **What it may use:** past views, follower growth, channel momentum, posting pace, and how the
  creator's posts on that topic did. All of it describes the time before the planning date. The
  topic is the only thing it knows about the planned post, because a planner has no title or length yet.
- **Range:** adjusted on July posts that the model did not train on.
- **Value of a creator:** expected (average) views, not typical views. A few posts go very big, and a
  budget buys the total.

## When agents disagree
| Conflict | Rule |
|---|---|
| Good forecast, auditor doubts | Value is cut, one post at most, 10% of the budget at most |
| Good forecast, cooling topic | One post, not two |

Neither is a ban, and the plan page names each case. A creator the manager insists on can pass the 10%
cap or a price limit, never the budget, and the page says which limit was passed. The page also plans again without each agent in turn and
says what that agent changed, judged by our own forecast.

## Assumptions, not findings
All prices. A second post is worth 75% of the first. How well topics fit products. Audience
country, which is guessed from the language of titles.

## Limits
- The goal reader handles common products and phrases, not every sentence. When it can't place a product it
  asks one question. A question from the manager never changes the plan by itself, and a change that moves
  the budget more than threefold is confirmed first.
- The second reader is a 49 MB download, so it loads in the background on a computer and only when needed on
  a phone. If it fails to load, the rules still work.
- It plans as if today were 1 August 2019, the last date the main dataset supports.
- It predicts views, not sales.
- Names are removed and creators are numbered, but someone with the source data
  could match the figures back to channels.
