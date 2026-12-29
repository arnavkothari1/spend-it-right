import { makePlan, whyNot, mostFollowed, why, options, doubts, rupees, each, count, NAMES } from "./engine.js";
import { readGoal, readReply, question, money } from "./reader.js";

const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(k => k !== null && k !== undefined));
  return n;
};
let data, plan, pending = null, offer = null, idea = null, history = [], approved = false;
const loaded = fetch("creators.json").then(r => r.json()).then(d => {
  data = d;
  $("#today").textContent = new Date(d.today + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
});

const names = ts => ts.map(t => NAMES[t]).join(", ").replace(/, ([^,]*)$/, " and $1");
const langName = { "indian-latin": "Hindi or English, Indian titles", latin: "Titles in Latin script" };
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

function assumptions(b) {
  const main = Object.entries(b.topics).sort((x, y) => y[1] - x[1]).slice(0, 4).map(x => x[0]);
  const s = [`I looked for creators who post about ${names(main)}`];
  if (b.avoid.length) s.push(`avoided ${names(b.avoid)}`);
  if (b.languages.length) s.push(`kept to ${b.languages.filter(l => l !== "indian-latin").map(l => l[0].toUpperCase() + l.slice(1)).join(" and ")}`);
  else if (b.market === "india") s.push("favoured creators whose titles suggest an Indian audience");
  return s.join(", ").replace(/, ([^,]*)$/, ", and $1") + ".";
}

function rangeBar(a, max) {
  const x = v => `${Math.max(0, Math.min(100, (v - 2.3) / (max - 2.3) * 100))}%`;
  const box = el("div", { className: "range", role: "img",
    ariaLabel: `Expected views from ${count(10 ** a.lo)} to ${count(10 ** a.hi)}, most likely ${count(a.views)}. Usual ${count(10 ** a.c.usual)}.` });
  const bar = el("i"), mid = el("b"), usual = el("u");
  bar.style.left = x(a.lo); bar.style.right = `calc(100% - ${x(a.hi)})`; mid.style.left = x(a.mid); usual.style.left = x(a.c.usual);
  box.append(bar, mid, usual);
  return box;
}

function pickCard(a, max) {
  const d = doubts(a);
  return el("section", { className: "pick", id: "c" + a.c.id },
    el("div", {}, el("span", { className: "pay", textContent: rupees(a.cost) }), el("span", { className: "small", textContent: plural(a.posts, "post") })),
    el("div", {},
      el("h3", { textContent: `Creator ${a.c.id}` }),
      el("span", { className: "small", textContent: `${count(a.c.followers)} followers. ${langName[a.c.lang] || "Titles in " + a.c.lang[0].toUpperCase() + a.c.lang.slice(1)}.` }),
      el("p", { textContent: (a.insisted ? "You asked for this creator. " : "") + why(a, data) }),
      rangeBar(a, max),
      el("span", { className: "small", textContent: `Likely between ${count(10 ** a.lo)} and ${count(10 ** a.hi)} views a post` }),
      d.length ? el("p", { className: a.c.check.length ? "check" : "small", textContent: (a.c.check.length ? "Check before paying: " : "Less sure because ") + d.join("; ") + "." }) : null));
}

function settled(p) {
  const out = [];
  const held = p.chosen.filter(a => a.doubtful);
  if (held.length) out.push(`${held.map(a => "Creator " + a.c.id).join(", ")}: the forecast says yes, but the numbers look unusual. I kept ${held.length === 1 ? "that" : "each"} to one small test post. An odd pattern is a reason to check, not proof of anything.`);
  const cut = p.missed.slice(0, 60).find(a => a.doubtful);
  if (cut) out.push(`Creator ${cut.c.id} could have made the plan on predicted views, but ${doubts(cut)[0]}. I put the money elsewhere.`);
  const cool = p.chosen.filter(a => a.trend === "cooling");
  if (cool.length) out.push(`${cool.map(a => "Creator " + a.c.id).join(", ")}: good forecast, cooling topic, so one post only.`);
  if (!out.length) out.push("Forecast, trend and creator checks pointed the same way for everyone in this plan.");
  return out;
}

function gaveUp(p) {
  const out = [], f = p.famous;
  if (f) {
    out.push(`The best-known name you could afford: Creator ${f.c.id}, with ${count(f.c.followers)} followers. One post costs ${rupees(f.c.price)} and I expect ${count(f.views)} views, or ${each(f.c.price / f.views)} a view. This plan pays about ${each(p.spent / p.total.mid)}.`);
  }
  const next = p.missed.find(a => !a.doubtful && a !== f && options(a, p.brief).length);
  if (next) out.push(`Next in line: Creator ${next.c.id}, ${rupees(next.c.price)} a post for about ${count(next.views)} views.`);
  if (p.left >= 25000) out.push(`${rupees(p.left)} is unspent. The remaining options cost more than ₹${p.brief.maxPerView} for each expected view or broke the limits you set. Say "spend it all" to override me.`);
  return out;
}

function wrong(p) {
  const top = [...p.chosen].sort((a, b) => b.views * b.posts - a.views * a.posts)[0];
  const t = data.test;
  return [
    `Creator ${top.c.id} is expected to bring the most views. If their first post is below ${count(10 ** top.lo)} after three months, my forecast for them was wrong. Hold their second post, if any, until the first has had two weeks.`,
    `If the whole plan is under ${count(p.total.lo)} views three months after each post, treat my forecast as wrong. Bad luck alone should do that only about one time in ten.`,
    `If real quotes differ from my simulated prices, the choice of creators can change. Get quotes before you commit.`,
    `I tested on later posts from ${t.creators.toLocaleString("en-IN")} creators. My error was ${Math.round(t.error_cut * 100)}% smaller than assuming each creator repeats their average, and ${Math.round(t.inside_80 * 100)}% of posts landed inside the range I gave. I predict views, not sales.`,
  ];
}

function draw(note) {
  const p = plan, memo = $("#memo");
  const kids = [];
  if (note) kids.push(el("p", { className: "changed", textContent: note }));
  kids.push(el("p", { className: "said", textContent: `“${p.brief.goal}”` }));
  if (!p.chosen.length) {
    kids.push(el("h1", { textContent: "I can't recommend spending on this yet." }),
      el("p", { textContent: "No creator in my data fits these limits. Loosen one: try any language, a different topic, or a larger budget." }));
  } else {
    kids.push(el("h1", { textContent: `Back ${plural(p.chosen.length, "creator")} with ${rupees(p.spent)}. Expect about ${count(p.total.mid)} views.` }),
      el("p", { textContent: `Eight times in ten I'd expect the total to land between ${count(p.total.lo)} and ${count(p.total.hi)}, three months after each post.` }),
      el("p", { className: "small", textContent: assumptions(p.brief) + " Correct me below if that's wrong." }));
    const strip = el("div", { className: "strip" });
    p.chosen.forEach(a => {
      const s = el("a", { href: "#c" + a.c.id, title: `Creator ${a.c.id}: ${rupees(a.cost)}`, textContent: a.cost / p.brief.budget > 0.07 ? a.c.id : "" });
      s.setAttribute("aria-label", `Creator ${a.c.id}, ${rupees(a.cost)}`); s.style.flex = `${a.cost} 1 0`; strip.append(s);
    });
    if (p.left > 0) { const h = el("span", { className: "held", textContent: p.left / p.brief.budget > 0.12 ? "held back" : "" }); h.style.flex = `${p.left} 1 0`; strip.append(h); }
    kids.push(strip, el("p", { className: "small", textContent: `How the ${rupees(p.brief.budget)} is split` + (p.left > 0 ? `, with ${rupees(p.left)} left` : "") }));
    const max = Math.max(...p.chosen.map(a => a.hi)) + 0.05;
    kids.push(el("h2", { textContent: "Whom to pay, and why" }),
      el("p", { className: "small", textContent: "Solid mark: my forecast. Bar: the likely range. Dashed line: their usual. Each step along the bar is a multiple, not an equal amount." }),
      ...p.chosen.map(a => pickCard(a, max)));
    const ul = xs => el("ul", {}, ...xs.map(x => el("li", { textContent: x })));
    kids.push(el("h2", { textContent: "Where the evidence disagreed" }), ul(settled(p)),
      el("h2", { textContent: "What this plan gives up" }), ul(gaveUp(p)),
      el("h2", { textContent: "What would prove me wrong" }), ul(wrong(p)));
    if (approved) kids.push(el("div", { className: "done", role: "status" }, el("strong", { textContent: "Approved." }),
      el("p", { textContent: "Nothing has been sent or paid. Next: get real quotes, then check the flagged creators." }),
      el("button", { type: "button", textContent: "Print or save the plan", onclick: () => window.print() })));
    else kids.push(el("div", { className: "act" }, el("button", { type: "button", textContent: "Approve this plan", onclick: approve }),
      history.length ? el("button", { type: "button", className: "quiet", textContent: "Undo last change", onclick: undo }) : null,
      el("button", { type: "button", className: "quiet", textContent: "Start over", onclick: () => location.reload() })));
  }
  if (!p.chosen.length && history.length) kids.push(el("div", { className: "act" }, el("button", { type: "button", textContent: "Undo last change", onclick: undo })));
  memo.replaceChildren(...kids.filter(Boolean));
  chips();
}

function chips() {
  const f = plan.famous, big = plan.chosen[0];
  const list = idea ? [["Yes, change it", () => { const i = idea; idea = null; change(i.brief, i.note); }], ["No, keep the plan", () => { idea = null; say("Kept as it was."); chips(); }]] : offer ? [["Yes, add them", () => accept()], ["No, keep the plan", () => { offer = null; say("Kept as it was."); chips(); }]] : [
    f && [`Why not Creator ${f.c.id}?`], plan.brief.budget > 600000 && ["Cut the budget to ₹6,00,000"], ["Play it safer"],
    big && [`Drop Creator ${big.c.id}`], ["What if I had 50% more?"], ["Who is the riskiest?"], ["Compare with the most followed"], ["Smaller creators only"], ["How sure are you?"]].filter(Boolean);
  $("#chips").replaceChildren(...list.map(([t, go]) => el("button", { type: "button", textContent: t, onclick: go || (() => reply(t)) })));
}

function say(text, me) {
  const p = el("p", { textContent: text, className: me ? "me" : "" });
  $("#talk").append(p);
  while ($("#talk").children.length > 6) $("#talk").firstChild.remove();
  p.scrollIntoView({ block: "nearest" });
}

function compare(old, now, notes) {
  const a = new Set(old.chosen.map(x => x.c.id)), b = new Set(now.chosen.map(x => x.c.id));
  const gone = [...a].filter(x => !b.has(x)), came = [...b].filter(x => !a.has(x));
  const s = [`I ${notes.join(", ")}.`];
  s.push(old.spent === now.spent && old.total.mid === now.total.mid ? "The plan stays the same."
    : `Spend went from ${rupees(old.spent)} to ${rupees(now.spent)}, and expected views from ${count(old.total.mid)} to ${count(now.total.mid)}.`);
  if (gone.length) s.push(`Out: ${gone.map(x => "Creator " + x).join(", ")}.`);
  if (came.length) s.push(`In: ${came.map(x => "Creator " + x).join(", ")}.`);
  if (!gone.length && !came.length) { if (old.spent !== now.spent) s.push("Same creators, different amounts."); };
  return s.join(" ");
}

function change(brief, notes) {
  const old = plan;
  history.push(plan); approved = false; offer = null;
  plan = makePlan(data, brief);
  const note = compare(old, plan, notes);
  draw(note); say("Done. The top of the plan says what changed.");
  $("#memo").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
function accept() { const id = offer; offer = null; change({ ...plan.brief, must: [...plan.brief.must, id] }, [`added Creator ${id} because you asked`]); }
function undo() { plan = history.pop(); approved = false; offer = null; draw("Back to the previous version."); say("Back to the previous version."); }
function approve() { if (!plan.chosen.length) return say("There is nothing to approve yet."); approved = true; draw(); say("Approved. Nothing has been sent or paid."); $(".done").scrollIntoView({ block: "center" }); }

function reply(text) {
  if (!text.trim()) return;
  say(text, true);
  if (offer) {
    if (/^(yes|ok|sure|add|do it)/i.test(text.trim())) return accept();
    if (/^no\b/i.test(text.trim())) { offer = null; say("Kept as it was."); return chips(); }
  }
  if (idea) {
    const i = idea; idea = null;
    if (/^(yes|ok|sure|do it|go)/i.test(text.trim())) return change(i.brief, i.note);
    if (/^no\b/i.test(text.trim())) { say("Kept as it was."); return chips(); }
  }
  const r = readReply(text, plan.brief);
  if (r.approve) return approve();
  if (r.brief && !r.ask) {
    if (r.brief.budget < 10000) return say("That is below the cheapest creator I would suggest. What is the most you could spend?");
    if (!Object.keys(r.brief.topics).length) return say("That would leave no topics to look at. Which one matters most?");
    return change(r.brief, r.note);
  }
  if (r.ask === "whynot" || r.ask === "famous") {
    const id = r.id || plan.famous?.c.id;
    if (!id) return say("Tell me the creator's number and I'll price the swap.");
    const a = whyNot(data, plan, id);
    offer = a.offer || null;
    say(a.text + (a.offer ? " Shall I add them anyway?" : ""));
    return chips();
  }
  if (r.ask === "why") {
    const a = plan.chosen.find(x => x.c.id === r.id);
    if (!a) return reply(`Why not creator ${r.id}?`);
    const d = doubts(a);
    return say(`Creator ${r.id}: ${why(a, data)}${d.length ? " What worries me: " + d.join("; ") + "." : ""}`);
  }
  if (r.ask === "whatif") {
    if (r.brief.budget < 10000 || !Object.keys(r.brief.topics).length) return say("That would leave nothing to plan with.");
    const p = makePlan(data, r.brief);
    if (!p.chosen.length) return say("Then no creator in my data would fit.");
    idea = r;
    const kept = p.chosen.filter(a => plan.chosen.some(b => b.c.id === a.c.id)).length, more = p.spent - plan.spent;
    const extra = more > 0 && p.total.mid > plan.total.mid ? ` Each extra view would cost about ${each(more / (p.total.mid - plan.total.mid))}, against ${each(plan.spent / plan.total.mid)} a view now.` : "";
    say(`I would back ${plural(p.chosen.length, "creator")} with ${rupees(p.spent)} and expect about ${count(p.total.mid)} views, against ${count(plan.total.mid)} now. ${kept} of today's ${plan.chosen.length} would stay.${extra} Shall I change the plan?`);
    return chips();
  }
  if (r.ask === "riskiest") {
    const a = plan.chosen.filter(x => x.doubtful).sort((x, y) => y.cost - x.cost)[0] || [...plan.chosen].sort((x, y) => (y.mid - y.lo) * y.cost - (x.mid - x.lo) * x.cost)[0];
    return say(`Creator ${a.c.id}, with ${rupees(a.cost)} at stake. A bad result would be ${count(10 ** a.lo)} views a post, against the ${count(a.views)} I expect.${doubts(a).length ? " What worries me: " + doubts(a).join("; ") + "." : ""} Say "drop creator ${a.c.id}" and I'll move the money.`);
  }
  if (r.ask === "undo") return history.length ? undo() : say("This is the first version, so there is nothing to undo.");
  if (r.ask === "thanks") return say("Good. Approve the plan when you're ready, or keep pushing back.");
  if (r.ask === "unknown") return say("My data has no gender or age for creators or their viewers, so I won't guess. I can choose by topic, language or size.");
  if (r.ask === "expensive") return reply(`What if I had ${rupees(Math.round(plan.brief.budget * 0.7 / 5000) * 5000)}?`);
  if (r.ask === "case") {
    const m = mostFollowed(data, plan), best = [...plan.chosen].sort((a, b) => b.views * b.posts / b.cost - a.views * a.posts / a.cost)[0];
    return say(`The strongest single pick is Creator ${best.c.id}: ${count(best.views)} expected views a post for ${rupees(best.c.price)}. ` +
      (m.total.mid ? `Paying the most-followed creators instead would bring about ${count(m.total.mid)} views, against ${count(plan.total.mid)} here. ` : "") + "The weak points are listed under \"What would prove me wrong\". Which creator bothers you most?");
  }
  if (r.ask === "unspent") return say(plan.left >= 5000 ? `${rupees(plan.left)} is unspent, because the next best options cost more than ₹${plan.brief.maxPerView} a view or break a limit. Say "spend it all" to override me.` : "Nothing meaningful is left: the plan uses the budget.");
  if (r.ask === "names") return say("I keep creators anonymous, and nobody has been contacted. The project team holds the private list that links each number to a channel.");
  if (r.ask === "prices") return say("The prices are simulated from each creator's followers and usual views. Nobody has quoted them. Get real quotes, then tell me to drop anyone who costs too much.");
  if (r.ask === "assumptions") return say(assumptions(plan.brief) + ` I kept any one creator to ${Math.round(plan.brief.maxShare * 100)}% of the budget and the plan to ${plan.brief.maxCreators} creators.`);
  if (r.ask === "followed") {
    const m = mostFollowed(data, plan);
    if (!m.picks.length) return say("None of the most-followed creators fits this budget.");
    return say(`Buying the most-followed creators who suit this goal would get ${plural(m.picks.length, "creator")} for ${rupees(m.spent)} and about ${count(m.total.mid)} views. This plan expects ${count(plan.total.mid)} for ${rupees(plan.spent)}.`);
  }
  if (r.ask === "sure") return say(wrong(plan).slice(-1)[0] + ` For this plan, that means ${count(plan.total.lo)} to ${count(plan.total.hi)} views.`);
  say("I didn't follow that. You can change the budget, a topic, a language or a creator, or ask why.");
}

async function begin(text) {
  await loaded;
  let b;
  if (pending) {
    b = readGoal(pending.goal + ". " + text);
    if (pending.need === "budget" && !b.budget) { const n = money("₹" + text.replace(/[₹,\s]/g, "")); if (n) b.budget = n; }
    if (pending.need === "budget" && money(text)) b.budget = money(text);
  } else b = readGoal(text);
  const q = question(b), ask = $("#ask");
  if (q) {
    pending = { goal: b.goal, need: q.need };
    ask.textContent = q.text; ask.hidden = false; $("#goal").value = ""; $("#goal").placeholder = "Your answer"; $("#goal").focus();
    return;
  }
  plan = makePlan(data, b);
  $("#start").hidden = true; $("#memo").hidden = false; $("#reply-form").hidden = false;
  draw(); scrollTo(0, 0);
}
$("#goal-form").addEventListener("submit", e => { e.preventDefault(); if ($("#goal").value.trim()) begin($("#goal").value); });
$("#goal").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#goal-form").requestSubmit(); } });
document.querySelectorAll("[data-goal]").forEach(b => b.addEventListener("click", () => { pending = null; begin(b.dataset.goal); }));
$("#reply-form").addEventListener("submit", e => { e.preventDefault(); const t = $("#reply").value; $("#reply").value = ""; reply(t); });
