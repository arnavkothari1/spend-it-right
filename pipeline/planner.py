"""Exact budget choice (0/1 knapsack in Rs 5,000 steps), used for the offline plan test."""
import numpy as np

from prices import STEP


def choose(value, cost, budget, cap_share=0.35):
    """Pick items maximising total value within budget; no item above cap_share of it."""
    B = int(budget // STEP)
    w = np.round(np.asarray(cost) / STEP).astype(int)
    v = np.asarray(value, float)
    ok = np.flatnonzero(w <= max(1, int(B * cap_share)))
    best, take = np.zeros(B + 1), np.zeros((len(ok), B + 1), bool)
    for r, i in enumerate(ok):
        cand = np.full(B + 1, -1.0)
        cand[w[i]:] = best[:B + 1 - w[i]] + v[i]
        take[r] = cand > best
        best = np.where(take[r], cand, best)
    out, b = [], B
    for r in range(len(ok) - 1, -1, -1):
        if take[r, b]:
            out.append(ok[r]); b -= w[ok[r]]
    return np.array(out, int)


def in_order(order, cost, budget, cap_share=0.35):
    """Buy down a ranked list, skipping what no longer fits (the most-followed baseline)."""
    left, out = budget, []
    for i in order:
        if cost[i] <= min(left, budget * cap_share):
            out.append(i); left -= cost[i]
    return np.array(out, int)
