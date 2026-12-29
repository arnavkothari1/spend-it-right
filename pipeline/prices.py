"""Simulated creator prices in rupees per post. No real price data exists in this project."""
import numpy as np

STEP = 5000


def price(followers, usual_views, scheme="blend"):
    f, v = np.asarray(followers, float), np.asarray(usual_views, float)
    p = {"followers": 6000 * (f / 10000) ** 0.6,
         "views": 3000 + 0.6 * v,                             # paid mostly for recent views
         "blend": 3000 * (f / 10000) ** 0.4 + 0.3 * v,              # default, used in the app
         }[scheme]
    return np.maximum(STEP, np.round(p / STEP) * STEP)
