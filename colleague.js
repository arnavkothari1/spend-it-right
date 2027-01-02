// Talks to the chat model (server/worker.js) and checks what comes back. The model reads the message and words an
// answer. It can't set a figure: its changes are re-read by the page's own rules, and an answer with a number or
// creator that is not in the plan or the message is thrown away.
import { NAMES } from "./engine.js";
export const HOME = "https://spend-it-right.kothariarnav00.workers.dev/";      // the worker's address; empty means the planner runs without the chat model

const UNIT = { crores: "crore", cr: "crore", lakhs: "lakh", lacs: "lakh", lac: "lakh", l: "lakh", percent: "%" };
const WORDS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
// Every figure in a text, with its unit, so that "8 lakh" does not vouch for "8 crore".
export const figures = t => [...t.toLowerCase().replace(/(\d),(?=\d)/g, "$1").matchAll(/(\d+(?:\.\d+)?)\s*(crores?|cr\b|lakhs?|lacs?|l\b|k\b|thousand|million|percent|%)?/g)]
  .map(([, n, u = ""]) => `${/^0\d{3}$/.test(n) ? n : +n} ${UNIT[u] || u}`.trim());
const rupees = f => { const [n, u] = f.split(" "); return String(Math.round(+n * ({ crore: 1e7, lakh: 1e5, k: 1e3, thousand: 1e3, million: 1e6 }[u] || 1))); };

// Is every figure in `said` also in the sources? Plain sums of money may be written either way: 6 lakh or 600000.
export function grounded(said, ...sources) {
  const all = sources.join("\n"), known = new Set(figures(all));
  for (const f of [...known]) known.add(rupees(f));
  for (const [w, n] of Object.entries(WORDS)) if (new RegExp(`\\b${w}\\b`, "i").test(all)) known.add(String(n));
  return figures(said).every(f => known.has(f) || / (crore|lakh|k|thousand|million)$/.test(f) && known.has(rupees(f)));
}

// Offers to do what the page cannot, or claims about results that cannot exist yet.
const OFFERS = /^(?:sure|got it|will)\b|\b(?:I|we)(?:'ll| will| can) (?:also )?(?:add|include|draft|note|set (?:up|a)|shift|track|review|write|schedule|prepare|create)\b|\b(?:were|was) observed\b|\badjust the channel mix\b|\blet me\b|\bwere (?:actually )?seen\b|\bwe could (?:consider )?add(?:ing)? creators on\b/i;
const PROMISES = /\b(?:I|we)(?:'ve| have|'ll| will| just)? (?:now )?(?:changed|cut|dropped|removed|added|raised|updated|adjusted|approved|sent|paid|contacted|swapped|replaced|change|drop|remove|add|update|send|pay|contact|approve)\b/i;
// What may be used from a reply: commands whose figures come from the manager, and an answer whose figures come from the plan.
export function checked(got, text, facts, talk = []) {
  const said = talk.map(x => x.text).join("\n");
  const commands = (Array.isArray(got?.commands) ? got.commands : []).filter(c => typeof c === "string" && c.length < 90).slice(0, 6);
  // "Half" may be written as 50%. A creator number the manager typed must be the one acted on, not a look-alike.
  const half = /\b(?:half|aadha)\b/i.test(text) ? "50%" : "";
  if (commands.some(c => !grounded(c, text, said, facts, half))) return null;
  const typed = [...text.matchAll(/(?<!(?:₹|\brs\.?)\s?|[\d,.])\d{4}(?![,.]?\d|\s*(?:rupees|rs\b))/gi)].map(m => m[0]);
  const acted = commands.map(c => c.match(/^(?:drop|add|keep|replace|why not|what if) creator (\d{4})/i)?.[1]).filter(Boolean);
  if (typed.length && acted.length && !acted.some(id => typed.includes(id))) return null;
  const answer = typeof got?.say === "string" ? got.say.trim().slice(0, 700) : "";
  const say = answer && grounded(answer, facts, text) && !PROMISES.test(answer) && !OFFERS.test(answer) ? answer : "";
  return commands.length || say ? { asking: got.asking === true, commands, say } : null;
}

// A goal the rules can't place: topics by name only, with weights that are ours.
export function goalFrom(got) {
  const real = xs => (Array.isArray(xs) ? xs : []).filter(k => k !== "any" && Object.hasOwn(NAMES, k));
  const strong = real(got?.strong).slice(0, 2), avoid = real(got?.avoid);
  if (!got?.product || !strong.length) return null;
  const topics = {};
  real(got.fair).slice(0, 3).forEach(k => { topics[k] = 0.5; });
  strong.forEach(k => { topics[k] = 1; });
  avoid.forEach(k => { delete topics[k]; });
  return Object.keys(topics).length ? { topics, avoid } : null;
}

// Null on any failure, so the page falls back to its own rules.
export async function ask(body, wait = 12000, home = HOME) {
  if (!home) return null;
  try {
    const r = await fetch(home, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(wait) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
