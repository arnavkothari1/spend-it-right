// The three agents and the budget choice. Every figure shown to the manager starts here.
export const STEP = 5000;
const Z80 = 1.2816;
export const NAMES = {
  beauty: "beauty and skincare", fashion: "fashion", fitness: "fitness", health: "health",
  food: "food", travel: "travel", study: "study and exams", money: "money", tech: "tech",
  gaming: "gaming", home: "home and DIY", comedy: "comedy", family: "family and kids",
  music: "music", sports: "sports", motivation: "motivation", film: "film", vlogs: "vlogs",
  autos: "cars and bikes", pets: "pets", any: "their usual content",
};
const KIND = { beauty: "skincare or beauty", study: "study", vlogs: "vlog", family: "family", home: "home", autos: "motoring", pets: "pet", any: "typical" };
const times = n => n === 1 ? "once" : n === 2 ? "twice" : `${n} times`;
export const CHECKS = {
  drop: n => `they lost over 2% of their followers within a week, ${times(n)} in six months`,
  jump: n => `followers jumped ${times(n)} in six months without more viewing`,
  purge: n => `their total view count shrank ${times(n)} in six months, so posts or views were removed`,
  quiet: () => "few of their followers are watching",
  hot: () => "far more views than their follower count would suggest",
};
// Average views, not typical views: a few big posts carry much of a campaign's total.
export const average = (mid, lo, hi) => 10 ** (mid + Math.log(10) / 2 * ((hi - lo) / (2 * Z80)) ** 2);
export const INDIAN = new Set(["hindi", "indian-latin", "bengali", "telugu", "tamil", "malayalam", "punjabi", "gujarati", "kannada"]);

export const rupees = n => "₹" + Math.round(n).toLocaleString("en-IN");
export const each = n => "₹" + (n < 1 ? n.toFixed(2) : n < 10 ? n.toFixed(1) : Math.round(n).toLocaleString("en-IN"));
export function count(n) {
  if (n >= 1e7) return +(n / 1e7).toPrecision(2) + " crore";
  if (n >= 1e5) return +(n / 1e5).toPrecision(2) + " lakh";
  return (+n.toPrecision(2)).toLocaleString("en-IN");
}

function audience(c, brief) {
  if (brief.languages.length)
    return brief.languages.includes(c.lang) || (brief.languages.includes("english") && c.lang === "latin") ? 1 : 0;
  if (brief.market === "india") return INDIAN.has(c.lang) ? 1 : 0.25;
  return c.lang === "latin" ? 1 : 0.25;
}

// Join the three agents' views of one creator into a value the planner can compare.
// `off` names one agent to leave out, so the page can show what that agent changed.
export function assess(c, brief, trends, off) {
  let best = null;
  for (const [topic, want] of Object.entries(brief.topics)) {
    const share = c.share[topic] || 0;
    if (!share || !c.next[topic]) continue;
    const fit = (want * Math.min(1, 0.4 + share)) ** 1.5;      // a loose match must be much cheaper to win
    let [mid, lo, hi] = c.next[topic];
    if (off === "forecast") { lo += c.usual - mid; hi += c.usual - mid; mid = c.usual; }
    if (!best || fit * average(mid, lo, hi) > best.fit * average(best.mid, best.lo, best.hi)) best = { topic, fit, mid, lo, hi, share };
  }
  if (!best) return null;
  if (Object.keys(c.share).some(t => brief.avoid.includes(t))) return null;
  const reach = audience(c, brief);
  if (!reach) return null;
  const [trend, lift] = off === "trend" ? ["steady", 0] : trends[best.topic] || ["not enough data", 0];
  best.mid += lift; best.lo += lift; best.hi += lift;      // what is likely to be left of the topic's move
  const doubtful = off !== "audit" && c.check.length > 0;
  // Settling rules: doubts limit exposure, they do not ban; a cooling topic gets no second post.
  const maxPosts = doubtful || trend === "cooling" ? 1 : 2;
  const views = 10 ** best.mid;
  const width = best.hi - best.lo;
  let worth = (brief.care === "safe" ? views : average(best.mid, best.lo, best.hi)) * best.fit * reach;
  if (brief.care === "safe") worth *= 10 ** (-(best.mid - best.lo) * 1.2);
  if (doubtful) worth *= brief.care === "safe" ? 0.1 : 0.6;
  return { c, ...best, reach, trend, doubtful, maxPosts, views, width, worth };
}

export function options(a, brief) {
  const cap = a.doubtful ? 0.1 : brief.maxShare;
  const out = [];
  for (let posts = 1; posts <= a.maxPosts; posts++) {
    const cost = Math.round(a.c.price * (posts === 2 ? 1.9 : 1) / STEP) * STEP;
    // Better to hand money back than to buy views nobody would pay this much for.
    if (cost / (a.views * posts) > brief.maxPerView) continue;
    if (brief.maxPay && cost > brief.maxPay) continue;
    if (cost <= brief.budget * cap) out.push({ posts, cost, worth: a.worth * (posts === 2 ? 1.75 : 1) });
  }
  return out;
}

// Exact choice: at most one option per creator, best total worth within the budget and head count.
export function choose(list, brief) {
  const B = Math.floor(brief.budget / STEP), K = brief.maxCreators;
  const W = B + 1, best = new Float64Array(W * (K + 1)), pick = [];
  for (const a of list) {
    const opts = options(a, brief), take = new Uint8Array(W * (K + 1));
    if (opts.length) for (let k = K; k >= 1; k--) for (let b = B; b >= 0; b--) {
      const at = k * W + b;
      let v = best[at], t = 0;
      opts.forEach((o, i) => {
        const w = o.cost / STEP;
        if (w <= b) { const n = best[(k - 1) * W + b - w] + o.worth; if (n > v) { v = n; t = i + 1; } }
      });
      best[at] = v; take[at] = t;
    }
    pick.push([a, opts, take]);
  }
  const chosen = [];
  let k = K, b = B;
  for (let i = pick.length - 1; i >= 0 && k > 0; i--) {
    const [a, opts, take] = pick[i], t = take[k * W + b];
    if (t) { const o = opts[t - 1]; chosen.push({ ...a, posts: o.posts, cost: o.cost }); b -= o.cost / STEP; k--; }
  }
  return chosen.sort((x, y) => y.cost - x.cost || y.views - x.views);
}

function random(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// Total views: 80% range from 2,000 draws, creators independent, a creator's posts moving together.
function draws(chosen) {
  const r = random(7), sums = [];
  for (let i = 0; i < 2000; i++) {
    let s = 0;
    for (const a of chosen) {
      const z = Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
      s += a.posts * 10 ** (a.mid + z * (z < 0 ? a.mid - a.lo : a.hi - a.mid) / Z80);
    }
    sums.push(s);
  }
  return sums.sort((x, y) => x - y);
}
export function expect(chosen) {
  const sums = draws(chosen);
  // The low figure is shown as "at least", so it is rounded down, never up.
  const unit = 10 ** (Math.floor(Math.log10(sums[200] || 1)) - 1);
  return { lo: Math.floor(sums[200] / unit) * unit, mid: sums[1000], hi: sums[1800] };
}

// How often the plan would reach a number of views, in the same draws.
export const chance = (chosen, views) => draws(chosen).filter(s => s >= views).length / 2000;

// The smallest budget, up to five times today's, whose plan has a middle estimate of at least a number of views.
export function budgetFor(data, brief, views) {
  for (let k = 1.1; k <= 5; k *= 1.15) {
    const budget = Math.ceil(brief.budget * k / 50000) * 50000, p = makePlan(data, { ...brief, budget });
    if (p.total.mid >= views) return p;
  }
  return null;
}

export function makePlan(data, brief, off) {
  const pool = [], out = new Set(brief.without), must = new Set(brief.must);
  for (const c of data.creators) {
    if (out.has(c.id)) continue;
    const a = assess(c, brief, data.trends, off);
    if (a && (!brief.maxFollowers || c.followers <= brief.maxFollowers) && (!brief.minFollowers || c.followers >= brief.minFollowers)) pool.push(a);
  }
  // Creators the manager insists on are paid for first; the rest of the budget is then optimised.
  // Their request may pass a price or spending limit, which is then recorded to be said, but never the budget.
  const kept = [];
  let left = brief.budget;
  for (const a of pool.filter(a => must.has(a.c.id))) {
    const cost = a.c.price;
    if (cost > left) continue;
    const over = [], cap = a.doubtful ? 0.1 : brief.maxShare;
    if (cost / a.views > brief.maxPerView) over.push(`${each(cost / a.views)} for each expected view is above my ceiling of ₹${brief.maxPerView}`);
    if (brief.maxPay && cost > brief.maxPay) over.push(`${rupees(cost)} is above your limit of ${rupees(brief.maxPay)} for one creator`);
    if (cost > brief.budget * cap) over.push(`${rupees(cost)} is above ${Math.round(cap * 100)}% of the budget, my cap for one creator${a.doubtful ? " with unusual numbers" : ""}`);
    kept.push({ ...a, posts: 1, cost, insisted: true, over }); left -= cost;
  }
  const rest = pool.filter(a => !must.has(a.c.id)).sort((x, y) => y.worth / y.c.price - x.worth / x.c.price);
  // Best value per rupee and best outright: enough candidates for the exact step to choose from.
  const short = new Set([...rest.slice(0, 90), ...[...rest].sort((x, y) => y.worth - x.worth).slice(0, 40)]);
  const sub = { ...brief, budget: left, maxCreators: Math.max(0, brief.maxCreators - kept.length) };
  const chosen = [...kept, ...choose([...short], sub)].sort((x, y) => y.cost - x.cost || y.views - x.views);
  const spent = chosen.reduce((s, a) => s + a.cost, 0);
  const ids = new Set(chosen.map(a => a.c.id));
  const missed = pool.filter(a => !ids.has(a.c.id)).sort((x, y) => y.worth - x.worth);
  const famous = pool.filter(a => !ids.has(a.c.id) && a.c.price <= brief.budget).sort((x, y) => y.c.followers - x.c.followers)[0] || null;
  const dropped = [...must].filter(id => !ids.has(id)).map(id => ({ id, why: pool.some(a => a.c.id === id)
    ? `One post costs ${rupees(pool.find(a => a.c.id === id).c.price)}, more than is left of the ${rupees(brief.budget)} budget.`
    : whyNot(data, { brief, chosen: [] }, id).text }));
  return { brief, chosen, spent, left: brief.budget - spent, pool, missed, famous, dropped,
           total: chosen.length ? expect(chosen) : { lo: 0, mid: 0, hi: 0 } };
}

// What the manager must be told about the creators they insisted on.
export function cautions(p) {
  const out = p.chosen.filter(a => a.over?.length).map(a => `You asked for Creator ${a.c.id}, so this plan goes past a limit: ${a.over.join("; ")}.`);
  const named = p.chosen.filter(a => a.insisted).length;
  if (named > p.brief.maxCreators) out.push(`You asked for ${named} creators by name, more than the limit of ${p.brief.maxCreators}.`);
  return [...out, ...p.dropped.map(d => `You asked for Creator ${d.id}, but they are not in this plan. ${d.why}`)];
}

// The smallest budget that gets any plan under these limits, from the creators' prices.
export function smallest(data, brief) {
  for (let budget = STEP; budget <= 1e6; budget += STEP) if (makePlan(data, { ...brief, budget }).chosen.length) return budget;
  return null;
}

// Creators asked for who would not be in the plan are taken back out of the request, with the reason, so nothing claims they were added.
export function honest(data, old, brief, notes) {
  const plan = makePlan(data, brief), asked = brief.must.filter(id => !old.brief.must.includes(id));
  const out = asked.filter(id => !plan.chosen.some(a => a.c.id === id));
  if (!out.length) return { brief, notes, failed: [] };
  const failed = out.map(id => whyNot(data, { ...plan, chosen: [], brief: { ...brief, must: brief.must.filter(x => x !== id) } }, id).text);
  // Half of a swap is not what was asked for.
  if (notes.some(n => n.startsWith("replaced "))) return { brief: old.brief, notes: [], failed };
  const ok = asked.filter(id => !out.includes(id));
  const kept = notes.flatMap(n => !out.some(id => n.includes(id)) ? [n] : ok.some(id => n.includes(id)) ? [`made sure Creator ${ok.filter(id => n.includes(id)).join(", ")} is in`] : []);
  return { brief: { ...brief, must: brief.must.filter(id => !out.includes(id)) }, notes: kept, failed };
}

// Plan again with each agent left out in turn, then judge every version by the full forecast.
export function influence(data, plan) {
  const now = new Set(plan.chosen.map(a => a.c.id)), out = {};
  for (const off of ["forecast", "trend", "audit"]) {
    const alt = makePlan(data, plan.brief, off);
    const real = alt.chosen.map(a => ({ ...assess(a.c, plan.brief, data.trends), posts: a.posts, cost: a.cost }));
    const odd = real.filter(a => a.doubtful), kept = plan.chosen.filter(a => a.doubtful);
    const sum = xs => xs.reduce((s, a) => s + a.cost, 0);
    out[off] = { swapped: real.filter(a => !now.has(a.c.id)).length, of: real.length, views: real.length ? expect(real).mid : 0,
      doubtful: sum(odd), doubtfulNow: sum(kept), second: real.filter(a => a.trend === "cooling" && a.posts > 1).map(a => a.c.id) };
  }
  return out;
}

// How this post compares with the creator's usual, in words.
export function versus(a) {
  const r = 10 ** (a.mid - a.c.usual);
  if (r >= 1.95) return `about ${r.toPrecision(2)} times their usual`;
  if (r >= 1.1) return `about ${Math.round((r - 1) * 100)}% above their usual`;
  if (r <= 0.9) return `about ${Math.round((1 - r) * 100)}% below their usual`;
  return "about their usual";
}

export function why(a, data, short) {
  const topic = NAMES[a.topic], s = [];
  s.push(`I expect ${count(a.views)} views from a ${KIND[a.topic] || topic} post, ${versus(a)}.`);
  s.push(a.share >= 0.6 ? `Most of their recent posts are about ${topic}.`
                        : `About ${Math.round(a.share * 100)}% of their recent posts are about ${topic}.`);
  if (a.trend === "growing") s.push(`That topic has been rising. I count on only ${Math.round(data.trend_kept * 100)}% of the rise lasting, because that is what lasted in my tests.`);
  if (a.trend === "cooling" && !short) s.push("That topic has been cooling, so I kept this to one post.");
  return s.join(" ");
}

export function doubts(a) {
  const s = a.c.check.map(([k, n]) => CHECKS[k](n));
  if (a.width > 1.6) s.push("their results swing widely");
  if (a.c.n <= 6) s.push(`I have only ${a.c.n} earlier posts to go on`);
  return s;
}

// The obvious alternative: buy down the list of the most followed until the money runs out.
export function mostFollowed(data, plan) {
  let left = plan.brief.budget;
  const picks = [];
  for (const a of [...plan.pool].sort((x, y) => y.c.followers - x.c.followers)) {
    if (picks.length < plan.brief.maxCreators && a.c.price <= Math.min(left, plan.brief.budget * 0.35)) {
      picks.push({ ...a, posts: 1, cost: a.c.price }); left -= a.c.price;
    }
  }
  return { picks, spent: plan.brief.budget - left, total: picks.length ? expect(picks) : { lo: 0, mid: 0, hi: 0 } };
}

// Answer "why not this creator?" by pricing the swap, not by guessing.
export function whyNot(data, plan, id) {
  const c = data.creators.find(x => x.id === id);
  if (!c) return { text: `I don't have a Creator ${id} in this data.` };
  if (plan.chosen.some(a => a.c.id === id)) return { text: `Creator ${id} is already in the plan.` };
  if (plan.brief.without.includes(id)) return { text: `You asked me to leave Creator ${id} out.` };
  const a = assess(c, plan.brief, data.trends);
  if (!a) {
    const avoid = Object.keys(c.share).filter(t => plan.brief.avoid.includes(t));
    const about = Object.keys(c.share).map(t => NAMES[t]).join(", ") || "nothing I could classify";
    if (avoid.length) return { text: `Creator ${id} posts about ${avoid.map(t => NAMES[t]).join(", ")}, which this plan avoids.` };
    const topical = Object.keys(plan.brief.topics).some(t => c.share[t]);
    return { text: topical ? `Creator ${id} posts in a language this plan leaves out.`
                           : `Creator ${id} posts about ${about}, which does not match this goal.` };
  }
  const { minFollowers: least, maxFollowers: most } = plan.brief;
  if (least && c.followers < least || most && c.followers > most) return { text: `Creator ${id} has ${count(c.followers)} followers, outside the size limit you set.` };
  if (c.price > plan.brief.budget) return { text: `Creator ${id} would cost ${rupees(c.price)} a post, more than the whole budget.` };
  const alt = makePlan(data, { ...plan.brief, must: [...plan.brief.must, id] });
  if (!alt.chosen.some(x => x.c.id === id)) return { text: `Creator ${id} no longer fits in the budget beside the creators you insisted on.` };
  const reasons = [];
  if (a.reach < 1) reasons.push("their titles suggest an audience outside your market");
  if (a.c.price / a.views > plan.brief.maxPerView)
    reasons.push(`that is about ${each(a.c.price / a.views)} a view, above the ₹${plan.brief.maxPerView} where I stop`);
  if (a.c.price > plan.brief.budget * plan.brief.maxShare) reasons.push("one post would take too much of the budget");
  const d = doubts(a);
  if (d.length) reasons.push(d.join(", and "));
  if (a.fit < 0.45) reasons.push(`only a loose match to your goal through ${NAMES[a.topic]}`);
  const gone = plan.chosen.filter(x => !alt.chosen.some(y => y.c.id === x.c.id)).map(x => x.c.id);
  const change = alt.total.mid / plan.total.mid - 1;
  const cost = Math.abs(change) < 0.02 ? "about the same total views"
    : `a middle estimate ${Math.round(Math.abs(change) * 100)}% ${change < 0 ? "lower" : "higher"} for total views`;
  let text = `Creator ${id} costs ${rupees(c.price)} a post and I expect ${count(a.views)} views.`;
  if (reasons.length) text += ` What held me back: ${reasons.join("; ")}.`;
  text += gone.length ? ` Adding them would push out Creator ${gone.join(", ")} and give ${cost}.` : ` Adding them would give ${cost}.`;
  return { text, offer: id, alt };
}

const ids = xs => xs.map(a => "Creator " + a.c.id).join(", ");
const flagged = p => p.chosen.filter(a => a.c.check.length);

// A smaller first step, for someone not ready to commit the whole sum.
export function firstRound(data, p) {
  const budget = Math.round(p.brief.budget * 0.3 / STEP) * STEP;
  if (budget < 100000 || p.brief.must.length) return null;
  const first = makePlan(data, { ...p.brief, budget });
  return first.chosen.length && first.spent < p.spent ? first : null;
}

// "Is this a good idea, or should I wait?"
export function verdict(p, first) {
  if (!p.chosen.length) return ["I would wait. No creator in my data fits these limits."];
  const out = [`The downside: about one time in ten I would expect the whole plan to bring under ${count(p.total.lo)} views for ${rupees(p.spent)}, against a middle estimate of ${count(p.total.mid)}.`];
  if (first) out.push(`There is a smaller step: ${rupees(first.spent)} with ${first.chosen.length} creator${first.chosen.length === 1 ? "" : "s"}, with a middle estimate of ${count(first.total.mid)} views, or under ${count(first.total.lo)} one time in ten.`,
    "My recommendation: take that first round instead of waiting or committing it all. Decide on the rest after three months, which is when my forecast counts the views.");
  else out.push(`My recommendation: get real quotes first. Go ahead if ${count(p.total.lo)} views would still be acceptable for the money. If not, wait or cut the budget.`);
  const odd = flagged(first || p);
  if (odd.length) out.push(`Check ${ids(odd)} before paying: their numbers look unusual.`);
  return out;
}

// "Why this creator?", and what their range means.
export function explain(p, a, data) {
  const fit = p.brief.topics[a.topic], rate = x => x.cost / (x.views * x.posts);
  const out = [`${a.insisted ? "You asked for this creator. " : ""}Creator ${a.c.id} is here to reach your buyers through ${NAMES[a.topic]}, which I judged a ${fit >= 0.8 ? "strong" : fit >= 0.5 ? "fair" : "loose"} match to your goal. About ${Math.round(a.share * 100)}% of their recent posts are about it.`];
  if (a.reach < 1) out.push("Their titles suggest an audience outside your market, which counted against them.");
  else if (p.brief.languages.length) out.push("They post in a language you asked for.");
  else if (p.brief.market === "india") out.push("Their titles suggest an Indian audience, which is a guess.");
  const others = p.chosen.filter(x => x.c.id !== a.c.id).map(rate).sort((x, y) => x - y);
  out.push(`At a simulated ${rupees(a.cost)} for ${a.posts > 1 ? "two posts" : "one post"}, they cost ${each(rate(a))} for each likely view.` +
    (others.length ? ` The other picks run from ${each(others[0])} to ${each(others.at(-1))}, and ${others.filter(x => x < rate(a)).length} of the ${others.length} are cheaper per view.` : ""));
  const times = 10 ** a.width, usual = data.test.typical_range_times;
  out.push(`The range, ${count(10 ** a.lo)} to ${count(10 ** a.hi)} views a post, is where I expect a post to land eight times in ten, with ${count(a.views)} in the middle.`,
    `The top is ${+times.toPrecision(2)} times the bottom, ${times > usual * 1.2 ? "wider than" : times < usual * 0.8 ? "narrower than" : "close to"} the ${Math.round(usual)} times that was typical in my tests. It is wide because posts differ a lot in views and I can't tell beforehand which will do well. I have ${a.c.n <= 6 ? "only " : ""}${a.c.n} earlier posts of theirs to go on.`);
  if (a.trend === "cooling") out.push(a.insisted ? "Their topic has been cooling, so be careful. They have one post because you asked for them, and creators added that way get one." : "Their topic has been cooling, so I kept this to one post.");
  if (a.c.check.length) out.push(`Check before paying: ${a.c.check.map(([k, n]) => CHECKS[k](n)).join("; ")}.`);
  return out.join(" ");
}

// What to do after approving, from the creators actually in the plan.
export function nextSteps(p) {
  const out = [`Get real quotes. My prices are simulated: ${p.chosen.map(a => `Creator ${a.c.id} ${rupees(a.cost)} for ${a.posts > 1 ? "two posts" : "one post"}`).join(", ")}.`];
  for (const a of flagged(p)) out.push(`Before paying Creator ${a.c.id}, check why ${a.c.check.map(([k, n]) => CHECKS[k](n)).join("; ")}.`);
  out.push("Ask each creator for their own audience report, and give each their own link or code.");
  const twice = p.chosen.filter(a => a.posts > 1);
  if (twice.length) out.push(`For ${ids(twice)}, agree one post first and decide on the second after two weeks.`);
  return out;
}
