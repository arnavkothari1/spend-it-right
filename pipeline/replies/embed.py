"""Sentence vectors from the same small model file the browser runs (bge-small-en-v1.5, 8-bit, MIT licence)."""
import sys
import urllib.request
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import ROOT  # noqa: E402

FOLDER = ROOT / "app/model"
BASE = "https://huggingface.co/Xenova/bge-small-en-v1.5/resolve/main/"


def fetch():
    FOLDER.mkdir(exist_ok=True)
    for remote, local in (("onnx/model_int8.onnx", "sentences.onnx"), ("vocab.txt", "vocab.txt"), ("tokenizer.json", "tokenizer.json")):
        target = (ROOT / "data" if local == "tokenizer.json" else FOLDER) / local
        if not target.exists():
            urllib.request.urlretrieve(BASE + remote, target)


def embed(texts):
    import onnxruntime as ort
    from tokenizers import Tokenizer
    fetch()
    tok, net = Tokenizer.from_file(str(ROOT / "data/tokenizer.json")), ort.InferenceSession(str(FOLDER / "sentences.onnx"))
    out = []
    for t in texts:                                   # one at a time, as in the browser
        ids = np.array([tok.encode(t.lower()).ids[:64]], np.int64)
        v = net.run(None, {"input_ids": ids, "attention_mask": np.ones_like(ids), "token_type_ids": np.zeros_like(ids)})[0][0, 0]
        out.append(v / np.linalg.norm(v))
    return np.array(out)
