"""Train the two small classifiers the app falls back on when its rules cannot place a sentence.

replies: what a manager's reply is asking. products: which topic's viewers suit a product.
Writes app/model/heads.json. The cross-validated scores are on sentences by the same author,
so they flatter the model; unseen.json holds the fairer test.
"""
import json
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold, cross_val_predict

from embed import FOLDER, embed

HERE = Path(__file__).resolve().parent


def replies():
    x, y, acts = [], [], {}
    for line in (HERE / "examples.txt").read_text().splitlines():
        if line.startswith("#") or not line.strip():
            continue
        if line.startswith("="):
            _, kind, rest = line.split(" ", 2)
            name, says = rest.split(" | ")
            acts[name] = [kind, says]
            if name == "other":
                continue
            line = says
        x.append(line.lower())
        y.append(name)
    return x, np.array(y), acts


def products():
    x, y = [], []
    for line in (HERE / "products.txt").read_text().splitlines():
        if ":" in line and not line.startswith("#"):
            topic, items = line.split(":", 1)
            for item in items.split(","):
                x.append(item.strip().lower())
                y.append(topic)
    return x, np.array(y)


def fit(x, y, c=30):
    e, head = embed(x), LogisticRegression(C=c, max_iter=3000, class_weight="balanced")
    names = np.array(sorted(set(y)))
    p = cross_val_predict(head, e, y, cv=StratifiedKFold(5, shuffle=True, random_state=0), method="predict_proba")
    top = names[np.argsort(-p, 1)[:, :3]]
    head.fit(e, y)
    sure = p.max(1)
    score = {"examples": len(x), "classes": len(names), "first": round(float((top[:, 0] == y).mean()), 2),
             "in_three": round(float((top == y[:, None]).any(1).mean()), 2),
             "sure": {str(t): [round(float((sure >= t).mean()), 2), round(float((top[:, 0] == y)[sure >= t].mean()), 2)] for t in (0.2, 0.25, 0.3, 0.35, 0.4, 0.5, 0.6)}}
    return {"names": names.tolist(), "w": np.round(head.coef_, 3).tolist(), "b": np.round(head.intercept_, 3).tolist()}, score


def main():
    x, y, acts = replies()
    r, rs = fit(x, y)
    p, ps = fit(*products())
    json.dump({"replies": {**r, "acts": acts}, "products": p}, open(FOLDER / "heads.json", "w"), separators=(",", ":"))
    print(json.dumps({"replies": rs, "products": ps}))


if __name__ == "__main__":
    main()
