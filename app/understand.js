// A second reader for sentences the rules cannot place. A small open language model turns the
// sentence into numbers, and two classifiers we trained pick the likeliest meanings. It runs in
// the browser, so nothing the manager types leaves the page. It only suggests: it never sets a figure.
const HOME = new URL("model/", import.meta.url).href;
let ready = null;

// The model's own way of cutting text into word pieces (BERT, lower case).
export function pieces(text, vocab) {
  const words = text.toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "").match(/[\p{P}!-\/:-@[-`{-~]|[^\s\p{P}!-\/:-@[-`{-~]+/gu) || [], ids = [101];
  for (const w of words) {
    const got = [];
    for (let i = 0; i < w.length;) {
      let j = w.length;
      while (j > i && !vocab.has((i ? "##" : "") + w.slice(i, j))) j--;
      if (j === i) { got.length = 0; got.push(100); break; }
      got.push(vocab.get((i ? "##" : "") + w.slice(i, j))); i = j;
    }
    ids.push(...got);
  }
  return [...ids.slice(0, 63), 102];
}

export function likeliest(head, v) {
  const s = head.w.map((w, k) => w.reduce((t, x, i) => t + x * v[i], head.b[k])), top = Math.max(...s);
  const e = s.map(x => Math.exp(x - top)), sum = e.reduce((a, b) => a + b);
  return head.names.map((name, k) => ({ name, p: e[k] / sum })).sort((a, b) => b.p - a.p);
}

export function wake() {
  return ready ||= (async () => {
    const [ort, words, heads] = await Promise.all([import(HOME + "ort.wasm.min.mjs"),
      fetch(HOME + "vocab.txt").then(r => r.text()), fetch(HOME + "heads.json").then(r => r.json())]);
    // A missing file comes back as an error page, which would read as a vocabulary and give nonsense.
    if (words.split("\n")[101]?.trimEnd() !== "[CLS]") throw new Error("vocab.txt is missing or damaged");
    ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = HOME;
    const net = await ort.InferenceSession.create(HOME + "sentences.onnx", { executionProviders: ["wasm"] });
    const vocab = new Map(words.split("\n").map((w, i) => [w.trimEnd(), i]));
    return { heads, async vector(text) {
      const ids = BigInt64Array.from(pieces(text, vocab), BigInt), n = [1, ids.length];
      const t = x => new ort.Tensor("int64", x, n);
      const out = await net.run({ input_ids: t(ids), attention_mask: t(ids.map(() => 1n)), token_type_ids: t(ids.map(() => 0n)) });
      const v = Array.from(Object.values(out)[0].data.slice(0, 384)), size = Math.hypot(...v);
      return v.map(x => x / size);
    } };
  })().catch(e => { ready = null; throw e; });
}

// Give up after a while, so a slow connection never blocks the manager.
export async function meaning(kind, text, wait = 25000) {
  const late = new Promise((_, no) => setTimeout(() => no(new Error("slow")), wait));
  try { const m = await Promise.race([wake(), late]); return { list: likeliest(m.heads[kind], await m.vector(text)), acts: m.heads.replies.acts }; }
  catch { return null; }
}
