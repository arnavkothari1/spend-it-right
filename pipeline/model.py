"""Influencer Intel: how a creator's next post should do against their usual posts."""
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor

from features import FEATURES


def gbm(loss="absolute_error", q=None):
    return HistGradientBoostingRegressor(
        loss=loss, quantile=q, max_iter=250, learning_rate=0.05, min_samples_leaf=60,
        l2_regularization=5.0, max_leaf_nodes=15, random_state=0)


class Model:
    """Predicts log10(views) minus the creator's usual: a middle guess and an 80% range."""

    def __init__(self, features=FEATURES):
        self.features = features

    def fit(self, train):
        last = train.cut.max()                      # the latest month is held back to set the range
        fit, held = train[train.cut < last], train[train.cut == last]
        self.lo = gbm("quantile", 0.1).fit(fit[self.features], fit.y - fit.usual)
        self.hi = gbm("quantile", 0.9).fit(fit[self.features], fit.y - fit.usual)
        self.adjust = 0.0
        p, y = self._range(held), held.y.values
        miss = np.maximum(p[0] - y, y - p[1])
        self.adjust = float(np.quantile(miss, min(1, 0.8 * (1 + 1 / len(miss)))))
        self.mid = gbm().fit(train[self.features], train.y - train.usual)
        return self

    def _range(self, d):
        u = d.usual.values
        return (u + self.lo.predict(d[self.features]) - self.adjust, u + self.hi.predict(d[self.features]) + self.adjust)

    def predict(self, d):
        mid = d.usual.values + self.mid.predict(d[self.features])
        lo, hi = self._range(d)
        return pd.DataFrame({"mid": mid, "lo": np.minimum(lo, mid), "hi": np.maximum(hi, mid)}, d.index)


def expected(mid, lo, hi):
    """Average views, not typical views: a few big posts carry much of a campaign's total."""
    sigma = (np.asarray(hi) - np.asarray(lo)) / (2 * 1.2816)
    return 10 ** (np.asarray(mid) + np.log(10) / 2 * sigma ** 2)
