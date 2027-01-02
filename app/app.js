import { INDIAN, influence, makePlan, whyNot, mostFollowed, budgetFor, chance, expect, why, options, doubts, smallest, honest, rupees, each, count, cautions, firstRound, verdict, explain, nextSteps, NAMES } from "./engine.js";
import { meaning, wake } from "./understand.js";
import { answer, readReply, question, yesNo } from "./reader.js";
import { save, load, forget } from "./saved.js";
import { HOME, ask as askModel, checked, figures, goalFrom } from "./colleague.js";

const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(k => k !== null && k !== undefined));
  return n;
};
let data, plan, pending = null, offer = null, idea = null, history = [], approved = false, begun = false, guessed = false;
const fail = text => { $("#error").textContent = text; };
const loaded = fetch("creators.json").then(r => r.json()).then(d => {
  data = d;
  $("#today").textContent = new Date(d.today + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
});
const noData = () => fail("I couldn't load the creator data, so I can't draft a plan. Check your connection and reload the page.");
loaded.catch(noData);
const storage = () => { try { return localStorage; } catch { return null; } };
// An approval only holds for the same creators at the same prices.
const signature = p => p.chosen.map(a => `${a.c.id}:${a.cost}`).join();
function keep() {
  const ok = save(storage(), { brief: plan.brief, history: history.slice(-20).map(p => p.brief), approved, signature: signature(plan) });
  $("#kept").textContent = ok ? "Your goal, your changes and any approval are saved in this browser only, until you start over. " + (HOME ? "What you type is sent to a chat model on Cloudflare to be read and answered. We don't store it." : "Nothing you type is sent anywhere.")
    : "This browser would not let me save your plan, so a reload will lose it.";
}

const names = ts => ts.map(t => NAMES[t]).join(", ").replace(/, ([^,]*)$/, " and $1");
const langName = { "indian-latin": "Hindi or English, Indian titles", latin: "Titles in Latin script" };
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
// Redrawing removes the control that had focus; callers check this first, then move focus themselves.
const focusIn = s => $(s).contains(document.activeElement);
const focusHeadline = () => $("#memo h1").focus({ preventScroll: true });
// Top of the plan, so the "what changed" note shows; the headline itself when that would leave it off screen.
function showHeadline() {
  const memo = $("#memo"), h = $("#memo h1"), bar = $("#reply-form");
  const room = innerHeight - (getComputedStyle(bar).position === "sticky" ? bar.offsetHeight : 0);
  const fits = h.getBoundingClientRect().bottom - memo.getBoundingClientRect().top <= room;
  (fits ? memo : h).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

const titled = l => l[0].toUpperCase() + l.slice(1);
// Every limit that is shaping the search, so a page with no plan says what to loosen.
const limits = b => [`a budget of ${rupees(b.budget)}`, `the topics ${names(Object.keys(b.topics))}`,
  b.maxFollowers && `up to ${count(b.maxFollowers)} followers`, b.minFollowers && `at least ${count(b.minFollowers)} followers`,
  b.maxPay && `at most ${rupees(b.maxPay)} for one creator`,
  b.languages.length && `${b.languages.filter(l => l !== "indian-latin").map(titled).join(" and ")} creators only`,
  b.avoid.length && `nothing about ${names(b.avoid)}`, b.without.length && `Creator ${b.without.join(", ")} left out`,
  b.maxPerView < 1000 && `no more than ₹${b.maxPerView} for each expected view`].filter(Boolean).join("; ");
const noPlan = () => `There is no plan to judge: no creator fits all of these limits: ${limits(plan.brief)}. Loosen one first.`;

function assumptions(p) {
  const b = p.brief, top = Object.entries(b.topics).sort((x, y) => y[1] - x[1]).slice(0, 4).map(x => x[0]);
  // Any topic that gets money is named too.
  const main = [...new Set([...top, ...p.chosen.map(a => a.topic)])].filter(k => k !== "any");
  const s = [`I looked for creators who post about ${names(main)}`];
  if (b.avoid.length) s.push(`avoided ${names(b.avoid)}`);
  if (b.languages.length) s.push(`kept to ${b.languages.filter(l => l !== "indian-latin").map(titled).join(" and ")}`);
  else if (b.market === "india") s.push("favoured creators whose titles suggest an Indian audience");
  if (b.maxPay) s.push(`paid nobody more than ${rupees(b.maxPay)}${b.must.length ? " unless you asked for them by name" : ""}`);
  const out = [s.join(", ").replace(/, ([^,]*)$/, ", and $1") + "."];
  if (b.cannot.length) out.push(`My data can't pick out ${b.cannot.join(" or ")}, so I did not filter on that.`);
  if (b.aim) out.push(`You mentioned ${b.aim}. I can only plan for views.`);
  return out.join(" ");
}

// One row per creator, so names, views and pay line up for comparison. The reasons open on demand.
function pickRow(a) {
  const d = doubts(a);
  const ask = (label, text) => el("button", { type: "button", className: "quiet", textContent: label, ariaLabel: `${label} Creator ${a.c.id}`, onclick: () => askAbout(text) });
  const small = (textContent, className = "small") => el("span", { className, textContent });
  const flag = a.doubtful ? (a.insisted ? "Unusual numbers" : "Kept small: unusual numbers") : a.trend === "cooling" ? (a.insisted ? "Topic cooling" : "Kept to one: topic cooling") : null;
  return el("details", { className: "pick", id: "c" + a.c.id, tabIndex: -1 },
    el("summary", {},
      el("div", { className: "who" }, el("h3", { textContent: `Creator ${a.c.id}` }),
        small(`${count(a.c.followers)} followers` + (a.topic === "any" ? "" : ` · ${NAMES[a.topic]}`)),
        flag ? small(flag) : null,
        a.c.check.length ? small("Check before paying: " + d.join("; ") + ".", "small check") : null),
      el("div", { className: "v" }, el("strong", { textContent: count(a.views) }), small(` views a post`), small(`${count(10 ** a.lo)} to ${count(10 ** a.hi)} likely`)),
      el("div", { className: "cost" }, el("strong", { textContent: rupees(a.cost) }), small(plural(a.posts, "post")))),
    el("div", { className: "why" },
      el("p", { textContent: (a.insisted ? "You asked for this creator. " : "") + why(a, data, true) }),
      el("p", { textContent: `Their usual post gets ${count(10 ** a.c.usual)} views. ${langName[a.c.lang] || "Titles in " + titled(a.c.lang)}.` }),
      d.length && !a.c.check.length ? el("p", { textContent: "Less sure because " + d.join("; ") + "." }) : null,
      el("div", { className: "card-act" }, ask("Why", `Why creator ${a.c.id}?`), ask("Drop", `Drop creator ${a.c.id}`))));
}
// A card button is the same as typing it. Where the reply bar is not pinned, focus follows the answer.
function askAbout(text) {
  reply(text);
  if (!focusIn("#memo h1") && getComputedStyle($("#reply-form")).position !== "sticky") $("#talk").focus();
}

function settled(p) {
  const out = [];
  const ours = p.chosen.filter(a => !a.insisted), asked = p.chosen.filter(a => a.insisted && (a.doubtful || a.trend === "cooling"));
  const held = ours.filter(a => a.doubtful && a.cost <= p.brief.budget * 0.1);
  if (held.length) out.push(`${held.map(a => "Creator " + a.c.id).join(", ")}: the forecast says yes, but the numbers look unusual. I kept ${held.length === 1 ? "that" : "each"} to one small test post. An odd pattern is a reason to check, not proof of anything.`);
  const cut = p.missed.slice(0, 60).find(a => a.doubtful);
  if (cut) out.push(`Creator ${cut.c.id} could have made the plan on predicted views, but ${doubts(cut)[0]}. I put the money elsewhere.`);
  const cool = ours.filter(a => a.trend === "cooling");
  if (cool.length) out.push(`${cool.map(a => "Creator " + a.c.id).join(", ")}: good forecast, cooling topic, so one post only.`);
  if (asked.length) out.push(`${asked.map(a => "Creator " + a.c.id).join(", ")}: you asked for ${asked.length === 1 ? "this creator, so they are" : "these creators, so they are"} in despite unusual numbers or a cooling topic.`);
  if (!out.length) out.push("Forecast, trend and creator checks pointed the same way for everyone in this plan.");
  return out;
}

// What each agent changed, found by planning again without it. Judged by our own forecast, and the page says so.
function agents(p) {
  const { forecast: f, trend: t, audit: a } = influence(data, p), now = p.total.mid, far = x => Math.abs(x / now - 1) >= 0.02;
  const others = n => n ? `${n} of the ${p.chosen.length > n ? "picks" : "creators"} would be ${n === 1 ? "someone else" : "different people"}` : "the same creators would be picked";
  const picks = n => `changed ${plural(n, "pick")}`;
  const out = [["Influencer Intel", f.swapped ? `without its forecast, going only by each creator's usual views, ${others(f.swapped)}` + (far(f.views) && f.views < now ? `, and the middle estimate would be ${count(now - f.views)} views lower.` : ", for about the same views.") : "its forecast agreed with each creator's usual views, so it changed nobody.",
    f.swapped ? picks(f.swapped) : "changed nobody"]];
  out.push(["Trend Scout", t.second.length ? `it stopped a second post on a cooling topic for ${t.second.map(x => "Creator " + x).join(", ")}.` : t.swapped ? `without it, ${others(t.swapped)}.` : "it changed nobody here.",
    t.second.length ? `stopped ${plural(t.second.length, "second post")}` : t.swapped ? picks(t.swapped) : "changed nobody"]);
  const kept = a.doubtful - a.doubtfulNow;
  out.push(["Campaign Auditor", kept > 0 ? `it kept ${rupees(kept)} away from creators with unusual numbers.` + (a.views > now && far(a.views) ? ` That caution lowers the middle estimate by about ${count(a.views - now)} views.` : "") : a.swapped ? `without it, ${others(a.swapped)}.` : "it found nothing here that changed the plan.",
    kept > 0 ? `kept ${rupees(kept)} from unusual numbers` : a.swapped ? picks(a.swapped) : "changed nothing"]);
  return out;
}

function gaveUp(p) {
  const out = [], f = p.famous;
  if (f) {
    out.push(`The best-known name you could afford: Creator ${f.c.id}, with ${count(f.c.followers)} followers. One post costs ${rupees(f.c.price)} and I expect ${count(f.views)} views, or ${each(f.c.price / f.views)} a view. At its middle estimate, this plan pays about ${each(p.spent / p.total.mid)}.`);
  }
  const next = p.missed.find(a => !a.doubtful && a !== f && options(a, p.brief).length);
  if (next) out.push(`Next in line: Creator ${next.c.id}, ${rupees(next.c.price)} a post for about ${count(next.views)} views.`);
  if (p.chosen.length === p.brief.maxCreators && p.brief.maxCreators <= 20) {
    const more = makePlan(data, { ...p.brief, maxCreators: p.brief.maxCreators * 2 });
    if (more.total.mid > p.total.mid * 1.1) out.push(`I stopped at ${p.brief.maxCreators} creators, because each one takes work to manage. With ${more.chosen.length}, the same budget lifts the middle estimate to about ${count(more.total.mid)} views. Say "up to ${more.chosen.length} creators" if you can handle that many.`);
  }
  if (p.left >= 25000) out.push(`${rupees(p.left)} is unspent. The remaining options cost more than ₹${p.brief.maxPerView} for each expected view or broke the limits you set. Say "spend it all" to override me.`);
  return out;
}

const biggest = () => [...plan.chosen].sort((a, b) => b.views * b.posts - a.views * a.posts)[0];
// Why the total is not the creators' separate figures added up.
const hits = "One or two posts can go far past their usual, so the creators' separate figures do not add up to the total.";
// The two figures for a whole plan, worded the same everywhere.
const sure = t => `count on at least ${count(t.lo)} views (a 9 in 10 chance), with a middle estimate of ${count(t.mid)}`;
function wrong(p) {
  const top = [...p.chosen].sort((a, b) => b.views * b.posts - a.views * a.posts)[0];
  const t = data.test;
  return [
    `Creator ${top.c.id} is expected to bring the most views. If their first post is below ${count(10 ** top.lo)} after three months, my forecast for them was wrong. Hold their second post, if any, until the first has had two weeks.`,
    `If the whole plan is under ${count(p.total.lo)} views three months after each post, treat my forecast as wrong. Bad luck alone should do that only about one time in ten.`,
    `The total depends on big hits. ${hits}`,
    `If real quotes differ from my simulated prices, the choice of creators can change. Get quotes before you commit.`,
    `I was tested once on ${t.creators.toLocaleString("en-IN")} creators I had never met. My error was ${Math.round(t.error_cut * 100)}% smaller than assuming each creator repeats their average, and ${Math.round(t.inside_80 * 100)}% of posts landed inside the range I gave. I predict views, not sales.`,
  ];
}

function startOver() {
  const button = el("button", { type: "button", id: "startover", className: "quiet", textContent: "Start over" });
  const cancel = () => { box.replaceWith(button); button.focus(); };
  const no = el("button", { type: "button", textContent: "No, keep this plan", onclick: cancel });
  const box = el("div", { className: "confirm", role: "group", onkeydown: e => { if (e.key === "Escape") cancel(); } },
    el("p", { id: "sure-ask", textContent: "Start over? This plan, your changes and any approval will be erased." }), no,
    el("button", { type: "button", className: "quiet", textContent: "Yes, erase and start over", onclick: () => { forget(storage()); location.reload(); } }));
  box.setAttribute("aria-labelledby", "sure-ask");
  // Focus lands on "No", so a second Enter keeps the plan.
  button.onclick = () => { button.replaceWith(box); no.focus(); };
  return button;
}

// What to do after approving, in a form that can be pasted into a sheet.
function terms(p) {
  const rows = [["Creator", "Posts", "Price", "Views to beat"],
    ...p.chosen.map(a => [`Creator ${a.c.id}`, String(a.posts), rupees(a.cost), count(10 ** a.lo)])];
  const copy = el("button", { type: "button", className: "quiet", textContent: "Copy the table", onclick: async () => {
    try { await navigator.clipboard.writeText(rows.map(r => r.join("\t")).join("\n")); copy.textContent = "Copied"; }
    catch { copy.textContent = "Couldn't copy, so select the table instead"; }
  } });
  const tr = (cells, tag) => el("tr", {}, ...cells.map(textContent => el(tag, { textContent })));
  return [el("table", {}, el("thead", {}, tr(rows[0], "th")), el("tbody", {}, ...rows.slice(1).map(r => tr(r, "td")))),
    el("p", { className: "small", textContent: "Prices are simulated. Views to beat is the low end of my range for one post, three months after it." }), copy];
}

function draw(note, undoable) {
  const p = plan, memo = $("#memo");
  const kids = [];
  $("#goal-line").replaceChildren(el("span", { textContent: p.brief.goal, title: p.brief.goal }), el("span", { textContent: ` · ${rupees(p.brief.budget)}` }));
  if (note) kids.push(el("div", { className: "changed" }, el("p", { textContent: note.text || note }),
    undoable && !approved && p.chosen.length ? el("button", { type: "button", className: "quiet", textContent: "Undo this change", onclick: undo }) : null,
    note.who ? el("details", {}, el("summary", { textContent: note.count }), el("p", { textContent: note.who })) : null));
  if (!p.chosen.length) {
    kids.push(el("h1", { tabIndex: -1, textContent: "I can't recommend spending on this yet." }),
      el("p", { textContent: `No creator in my data fits all of these limits: ${limits(p.brief)}. Loosen one and I will plan again.` }));
  } else {
    const changed = agents(p), strong = textContent => el("strong", { textContent });
    kids.push(el("h1", { tabIndex: -1, className: "figure" }, el("span", { textContent: "Count on at least, 9 times in 10 " }), strong(`${count(p.total.lo)} views`)),
      el("p", { className: "sub" }, "Middle estimate ", strong(count(p.total.mid)), " · ", strong(rupees(p.spent)), " across ", strong(plural(p.chosen.length, "creator"))),
      el("div", { className: "top-act" }, ...(approved ? [strong("Approved."), el("a", { href: "#done", textContent: "See the next steps" })]
        : [el("button", { type: "button", textContent: "Approve this plan", onclick: approve })])));
    // The strip is a picture only: narrow segments are too small to press, so the links are in the list below it.
    const strip = el("div", { className: "strip", ariaHidden: "true" });
    const most = Math.max(...p.chosen.map(a => a.cost));
    p.chosen.forEach(a => {
      const s = el("i", { title: `Creator ${a.c.id}: ${rupees(a.cost)}` });
      s.style.flex = `${a.cost} 1 0`;
      // Darker means more money, so equal payments look equal and no shade reads as a category.
      s.style.background = `color-mix(in srgb, var(--link) ${Math.round(25 + 75 * a.cost / most)}%, var(--bg))`;
      strip.append(s);
    });
    if (p.left > 0) { const h = el("i", { className: "held", title: `Held back: ${rupees(p.left)}` }); h.style.flex = `${p.left} 1 0`; strip.append(h); }
    kids.push(strip, el("details", { className: "split" }, el("summary", { textContent: `How the ${rupees(p.brief.budget)} is split` + (p.left > 0 ? `, with ${rupees(p.left)} left` : "") }),
      el("ul", {}, ...p.chosen.map(a => el("li", {}, el("a", { href: "#c" + a.c.id, textContent: `Creator ${a.c.id}` }), `: ${rupees(a.cost)}`)), p.left > 0 ? el("li", { textContent: `Held back: ${rupees(p.left)}` }) : null)));
    kids.push(el("h2", { className: "sr", textContent: "Whom to pay, and why" }),
      ...p.chosen.slice(0, p.chosen.length > 6 ? 5 : 6).map(pickRow));
    if (p.chosen.length > 6) {
      const small = p.chosen.slice(5);
      kids.push(el("details", { id: "rest" }, el("summary", { textContent: `${small.length} smaller picks, ${rupees(small.reduce((s, a) => s + a.cost, 0))} together` }), ...small.map(pickRow)));
    }
    kids.push(el("p", { className: "small", textContent: assumptions(p) + " Correct me below if that's wrong." }));
    const ul = xs => el("ul", {}, ...xs.map(x => el("li", { textContent: x })));
    const clash = settled(p), lost = gaveUp(p), held = p.chosen.filter(a => !a.insisted && (a.doubtful || a.trend === "cooling")).length;
    kids.push(el("h2", { textContent: "How sure, and why" }),
      ul([`My three agents: ${changed.map(([name, , short]) => `${name} ${short}`).join("; ")}.`,
        `About one time in ten I'd expect more than ${count(p.total.hi)} views in total, three months after each post.`,
        held ? `Disagreements: ${plural(held, "creator")} held back for unusual numbers or a cooling topic.` : `Disagreements: ${clash.length === 1 && clash[0].startsWith("Forecast") ? "none in this plan" : p.chosen.some(a => a.insisted && (a.doubtful || a.trend === "cooling")) ? "a doubt about a creator you asked for" : "a creator was left out over a doubt"}.`,
        `Given up: ${p.famous ? `Creator ${p.famous.c.id}, the best-known name you could afford` : lost.length ? "other creators and options" : "nothing notable"}.`,
        `Wrong if: the whole plan gets under ${count(p.total.lo)} views.`]),
      el("details", { id: "sure" }, el("summary", { textContent: "Show how sure, and why" }),
        el("h2", { textContent: "What each agent changed" }),
        el("p", { className: "small", textContent: "I planned again without each one. Views are my middle estimate." }),
        el("ul", {}, ...changed.map(([name, what]) => el("li", {}, el("strong", { textContent: name + ": " }), what))),
        el("h2", { textContent: "Where the evidence disagreed" }), ul(clash),
        el("h2", { textContent: "What this plan gives up" }), ul(lost),
        el("h2", { textContent: "What would prove me wrong" }), ul(wrong(p))));
    if (approved) kids.push(el("div", { className: "done", id: "done", tabIndex: -1 }, el("strong", { textContent: "Approved." }),
      el("p", { textContent: "Nothing has been sent or paid. Next:" }),
      el("ul", {}, ...nextSteps(p).map(t => el("li", { textContent: t }))), ...terms(p),
      el("div", { className: "act" }, el("button", { type: "button", textContent: "Print or save the plan", onclick: () => window.print() }),
        el("button", { type: "button", className: "quiet", textContent: "Undo approval", onclick: undo }), startOver())));
    else {
      // Someone unsure of the whole sum gets a smaller first step instead of only yes or no.
      const first = firstRound(data, p);
      if (first) kids.push(el("p", { className: "first" }, `Not ready to commit it all? A first round of ${rupees(first.spent)} with ${plural(first.chosen.length, "creator")} has a middle estimate of ${count(first.total.mid)} views. `,
        el("button", { type: "button", className: "link", textContent: "Switch to that plan", onclick: () => change(first.brief, ["cut the plan to a first round"]) })));
      kids.push(el("div", { className: "act" }, el("button", { type: "button", textContent: "Approve this plan", onclick: approve }),
      history.length ? el("button", { type: "button", className: "quiet", textContent: "Undo last change", onclick: undo }) : null,
      startOver()));
    }
  }
  if (!p.chosen.length) kids.push(el("div", { className: "act" }, history.length ? el("button", { type: "button", textContent: "Undo last change", onclick: undo }) : null, startOver()));
  // Straight after the headline block, so a broken limit is never far down the page.
  kids.splice(kids.findIndex(k => k?.tagName === "H1") + (p.chosen.length ? 2 : 1), 0, ...cautions(p).map(t => el("p", { className: "check", textContent: t })));
  memo.replaceChildren(...kids.filter(Boolean));
  chips();
  keep();
}

function chips() {
  const button = ([t, go]) => el("button", { type: "button", textContent: t, onclick: go || (() => reply(t)) });
  const keepIt = () => { idea = offer = null; say("Kept as it was."); chips(); };
  if (idea) return showChips([[idea.yes || "Yes, change it", () => { const i = idea; idea = null; change(i.brief, i.note); }], ["No, keep the plan", keepIt]].map(button));
  if (offer) return showChips([["Yes, add them", () => accept()], ["No, keep the plan", keepIt]].map(button));
  const b = plan.brief;
  if (!plan.chosen.length) return showChips([...[(b.maxFollowers || b.minFollowers) && ["Creators of any size"], b.maxPay && ["Lift the cap"],
    b.languages.length && ["Any language"], ["What if I had 50% more?"], history.length && ["Undo last change", undo]].filter(Boolean).map(button)]);
  const f = plan.famous, big = plan.chosen[0], odd = plan.chosen.some(a => a.doubtful);
  // The few that fit this plan come first; the rest sit behind one button.
  const all = [approved && ["Summarise this for my boss"], approved && ["How do we track the results?"], !approved && ["Should I wait?"],
    f && [`Why not Creator ${f.c.id}?`], odd && ["Who is the riskiest?"], plan.brief.budget > 600000 ? ["Cut the budget to ₹6,00,000"] : ["What if I had 50% more?"],
    ["Play it safer"], big && [`Drop Creator ${big.c.id}`], ["What if I had 50% more?"], ["Who is the riskiest?"], ["Can we get 1 crore views?"],
    ["Compare with the most followed"], ["Summarise this for my boss"], ["Smaller creators only"], ["How sure are you?"]].filter(Boolean);
  const list = [...new Map(all.map(x => [x[0], x])).values()].map(button), rest = list.slice(4);
  rest.forEach(b => { b.hidden = true; });
  const more = el("button", { type: "button", className: "more", textContent: "More questions", ariaExpanded: "false", onclick: () => {
    const open = more.ariaExpanded !== "true";
    more.ariaExpanded = String(open); more.textContent = open ? "Fewer questions" : "More questions";
    rest.forEach(b => { b.hidden = !open; });
  } });
  showChips([...list.slice(0, 4), more, ...rest]);
}
function showChips(buttons) {
  const had = focusIn("#chips");
  guessed = false;
  $("#chips").replaceChildren(...buttons);
  // Not the first new button: a second Enter would run something the user did not choose.
  if (had) $("#chips").focus();
}

function say(text, me) {
  const shown = new Set(plan?.chosen.map(a => a.c.id)), named = new Set();
  const p = el("p", { className: me ? "me" : "" }, ...text.split(/(Creator \d{4})/).map(part => {
    const id = /^Creator (\d{4})$/.exec(part)?.[1];
    if (me || !shown.has(id)) return part;
    named.add(id);
    return el("a", { href: "#c" + id, textContent: part });
  }));
  // A reply about one creator marks their card.
  if (!me) {
    document.querySelectorAll(".pick.about").forEach(c => c.classList.remove("about"));
    if (named.size === 1) { const card = $("#c" + [...named][0]); card?.classList.add("about"); if (card && $("#rest")?.contains(card)) $("#rest").open = true; }
  }
  $("#talk").append(p);
  $("#talk").tabIndex = 0; // keyboard scrolling; set once it has content, so there is no empty tab stop
  while ($("#talk").children.length > 6) $("#talk").firstChild.remove();
  if (me) earlier(false); else earlier($("#older").ariaExpanded === "true");
  p.scrollIntoView({ block: "nearest" });
  // A question must be readable beside its Yes and No, so show where it ends.
  if (!me && text.endsWith("?")) $("#talk").scrollTop = $("#talk").scrollHeight;
}

// Only the latest exchange shows, so the reply area stays small; older ones open on request.
function earlier(open) {
  const all = [...$("#talk").children], from = all.map(p => p.className).lastIndexOf("me");
  all.forEach((p, i) => { p.hidden = !open && i < from; });
  Object.assign($("#older"), { hidden: from <= 0, ariaExpanded: String(open), textContent: open ? "Hide earlier replies" : "Show earlier replies" });
}
// A mouse wheel moves along the one row of suggestions.
$("#chips").addEventListener("wheel", e => {
  const row = $("#chips");
  if (row.scrollWidth <= row.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  e.preventDefault(); row.scrollLeft += e.deltaY;
}, { passive: false });
$("#older").addEventListener("click", () => earlier($("#older").ariaExpanded !== "true"));

const and = xs => xs.length < 2 ? xs.join() : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;
function compare(old, now, notes) {
  const a = new Set(old.chosen.map(x => x.c.id)), b = new Set(now.chosen.map(x => x.c.id));
  const gone = [...a].filter(x => !b.has(x)), came = [...b].filter(x => !a.has(x));
  // One line of figures; who moved is a click away.
  const figure = (label, was, is) => was === is ? `${label} unchanged at ${is}.` : `${label} ${was} → ${is}.`;
  const same = old.spent === now.spent && old.total.mid === now.total.mid;
  const text = [`I ${and(notes)}.`, ...(same ? ["The plan stays the same."] : [figure("Spend", rupees(old.spent), rupees(now.spent)),
    figure("Views to count on (9 in 10)", count(old.total.lo), count(now.total.lo)), figure("Middle estimate", count(old.total.mid), count(now.total.mid))])];
  if (!gone.length && !came.length && old.spent !== now.spent) text.push("Same creators, different amounts.");
  const list = (label, ids) => ids.length ? `${label}: ${ids.map(x => "Creator " + x).join(", ")}.` : "";
  return { text: text.join(" "), who: [list("Out", gone), list("In", came)].filter(Boolean).join(" "),
    count: [gone.length && `${gone.length} out`, came.length && `${came.length} in`].filter(Boolean).join(", ") };
}

const tooSmall = brief => {
  const min = smallest(data, brief);
  return min && brief.budget < min ? `${rupees(Math.max(0, brief.budget))} is too small to plan with. The minimum for this goal is ${rupees(min)}.` : null;
};

function change(asked, said) {
  const old = plan, { brief, notes, failed } = honest(data, old, asked, said);
  idea = offer = null; // an unanswered suggestion or offer was priced against the plan being replaced
  if (!notes.length) { say(`${failed.join(" ")} I changed nothing.`); return chips(); }
  if (JSON.stringify(brief) === JSON.stringify(old.brief)) { say([...failed, "Nothing changed: the plan already does that."].join(" ")); return chips(); }
  const fromMemo = focusIn("#memo");
  history.push(plan);
  plan = makePlan(data, brief);
  // An approval stands only while the creators and prices do.
  const lapsed = approved && signature(plan) !== signature(old);
  const withdrawn = lapsed ? " Your approval was withdrawn, so approve the plan again if you are happy with it." : "";
  if (lapsed) approved = false;
  const diff = compare(old, plan, notes);
  draw({ ...diff, text: diff.text + withdrawn }, true);
  if (fromMemo) focusHeadline();
  say(`Done: I ${and(notes)}. ${now()} The top of the plan shows what changed.${withdrawn}`);
  if (failed.length) say(failed.join(" "));
  cautions(plan).forEach(t => say(t));
  // On short screens the reply bar is not pinned, so scrolling away would lose the focused reply control.
  if (getComputedStyle($("#reply-form")).position === "sticky" || !focusIn("#reply-form"))
    showHeadline();
}
const now = () => plan.chosen.length ? `Now ${rupees(plan.spent)}: ${sure(plan.total)}.` : "No creator fits now.";
function accept() { const id = offer; offer = null; change({ ...plan.brief, must: [...plan.brief.must, id] }, [`added Creator ${id} because you asked`]); }
// Undo takes back the approval first, then earlier changes.
function undo() {
  newer();
  const fromMemo = focusIn("#memo");
  offer = idea = null;
  if (approved) {
    approved = false; draw(); say("Approval withdrawn.");
    if (fromMemo) $("#memo .act button").focus();
    return;
  }
  plan = history.pop(); draw("Back to the previous version.");
  if (fromMemo) focusHeadline();
  say(`Back to the previous version. ${now()}`);
  if (fromMemo) showHeadline(); // after say(), which scrolls to the reply on short screens
}
function approve() {
  newer();
  if (!plan.chosen.length) return say("There is nothing to approve yet.");
  const fromMemo = focusIn("#memo");
  approved = true; idea = offer = null; draw(); say("Approved. Nothing has been sent or paid.");
  $(".done").scrollIntoView({ block: "start" }); // the next steps start at the top, clear of the reply bar
  if (fromMemo) $(".done").focus({ preventScroll: true });
}

function reply(text, quiet) {
  if (!text.trim()) return;
  if (!quiet) { newer(); latest = text; say(text, true); }
  if (guessed) chips(); // "Is it one of these?" belongs to the message before
  // Only a whole yes or no answers a pending offer or idea. Anything else drops it and is read normally.
  const said = yesNo(text), waiting = offer || idea;
  if (offer) {
    if (said === "yes") return accept();
    offer = null; chips();
    if (said === "no") return say("Kept as it was.");
  }
  if (idea) {
    const i = idea; idea = null; chips();
    if (said === "yes") return change(i.brief, i.note);
    if (said === "no") return say("Kept as it was.");
  }
  const r = readReply(text, plan.brief, plan.chosen.map(a => a.c.id));
  // A loose answer to a suggestion must not approve the plan it was meant to change.
  if (waiting && r.approve && !/approv/i.test(text)) return say("I did not understand that as an answer, so the plan is unchanged and not approved.");
  const before = plan;
  act(r, text);
  if (waiting && plan === before && !offer && !idea) say("I've set my earlier suggestion aside, and it changed nothing. Ask again if you want it.");
}

// Questions that can be answered when no creator fits. The rest would judge a plan that isn't there.
const NO_PLAN_NEEDED = new Set([undefined, "whatif", "declined", "approvelater", "dollars", "howmuch", "toosmall", "platform", "unknown", "cannot",
  "engagement", "names", "prices", "sales", "content", "deal", "when", "newproduct", "range", "assumptions", "expensive", "restart", "undo"]);

// Everything the chat model may draw on: the plan in the page's own words and figures.
function facts() {
  const p = plan, b = p.brief;
  return [`Goal: ${b.goal}`, `Budget: ${rupees(b.budget)}. Spent: ${rupees(p.spent)}. Left: ${rupees(p.left)}. Creators in the plan: ${p.chosen.length}.`,
    `The whole plan: ${sure(p.total)}. About one time in ten it passes ${count(p.total.hi)} views, three months after each post.`,
    assumptions(p), ...p.chosen.map(a => `Creator ${a.c.id}: paid ${rupees(a.cost)} for ${plural(a.posts, "post")}, ${count(a.c.followers)} followers, ${langName[a.c.lang] || a.c.lang}. ${why(a, data)} Likely range ${count(10 ** a.lo)} to ${count(10 ** a.hi)} views a post. ${a.c.check.length ? "Check before paying: " : doubts(a).length ? "Less sure: " : ""}${doubts(a).join("; ")}`),
    ...(p.chosen.length ? [...agents(p).map(([n, w]) => `${n}: ${w}`), ...gaveUp(p), ...wrong(p)] : []), ...cautions(p),
    "All prices are simulated. Nobody has been contacted or paid. Creators are real YouTube channels shown by number only.",
    "Not in the data: sales, gender, age, location, likes, comments, watch time, what a creator charges, other platforms, content or scripts."].join("\n");
}

const talked = [];
let turn = 0, latest = "";
// Whatever the manager does next makes an answer still on its way out of date.
const newer = () => { turn++; latest = ""; $("#busy").textContent = ""; };
// A typed message. The chat model reads it; the rules carry it out, and read it themselves if the model can't be used.
async function hear(text) {
  if (!text.trim()) return;
  const exact = readReply(text, plan.brief, plan.chosen.map(a => a.c.id)), simple = (offer || idea) && yesNo(text) || exact.approve || ["undo", "restart", "approvelater"].includes(exact.ask)
    // A short question that our own sums answer exactly needs no chat model.
    || ["wait", "target", "whynot", "flop", "riskiest"].includes(exact.ask) && !exact.asks && !exact.missed && text.trim().split(/\s+/).length <= 7;
  if (!HOME || simple) return reply(text);
  say(text, true);
  latest = text;
  const mine = ++turn, seen = plan, known = facts(), slow = setTimeout(() => { if (mine === turn) $("#busy").textContent = "Thinking it over…"; }, 500);
  const got = checked(await askModel({ kind: "reply", text, facts: known, talk: talked }), text, known, talked.filter(x => x.me));
  clearTimeout(slow);
  if (mine === turn) $("#busy").textContent = "";
  // A newer message or a changed plan makes this answer out of date.
  if (mine !== turn || seen !== plan) {
    // Nothing is lost if they sent the same words again, or asked to start over.
    if (!(mine !== turn && latest === text) && readReply(latest, plan.brief).ask !== "restart") say(`I didn't act on “${text}”, because something else happened while I was reading it. Send it again if you still want it.`);
    return;
  }
  talked.push({ me: true, text });
  const order = plan.chosen.map(a => a.c.id), read = got?.commands.map(c => readReply(c, plan.brief, order)) || [];
  if (!got || read.some(r => r.unclear || r.missed || r.approve)) return reply(text, true);
  const waiting = offer || idea, before = plan;
  offer = idea = null; chips();
  const changes = got.commands.filter((_, i) => read[i].brief), sums = read.filter(r => r.ask);
  const r = changes.length ? readReply(changes.join(". "), plan.brief, order) : null;
  if (r && !r.brief) return reply(text, true);
  const whatif = r && (got.asking || r.ask === "whatif");
  // After a change, figures in the answer would describe the old plan.
  const answer = got.say && (!r || !figures(got.say.replace(/creators? \d{4}/gi, "")).length) ? got.say : "";
  const tell = () => { if (answer) { say(answer); talked.push({ text: answer }); } };
  // The answer goes above anything that ends in a question, so the question stays beside its Yes and No.
  if (!r || whatif) tell();
  if (r) act({ brief: r.brief, note: r.note, ...(whatif ? { ask: "whatif" } : {}) }, text);
  sums.forEach(r => act(r, text));
  if (r && !whatif) tell();
  if (!answer && !r && !sums.length) return reply(text, true);
  if (waiting && plan === before && !offer && !idea) say("I've set my earlier suggestion aside, and it changed nothing. Ask again if you want it.");
}

function act(r, text) {
  // Several things in one message: make the changes, answer each question, then admit what was left out.
  if (r.asks || r.missed) {
    const { asks = [], missed = [], ...main } = r;
    if (main.brief) act(main, text);
    asks.forEach(a => act(a, text));
    if (missed.length) say(`I did not act on this part: ${missed.map(m => `“${m}”`).join(", ")}. Say it another way and I'll try again.`);
    return;
  }
  if (r.ask === "declined") return say(`I changed nothing for “${r.said}”. It reads as something you don't want, and I can't tell what you want instead. Say what to do, for example "make it ${rupees(plan.brief.budget * 0.8)}" or "drop the second one".`);
  if (r.ask === "approvelater") return say("Look at the changed plan first, then approve it.");
  if (r.approve) return approve();
  if (r.brief && !r.ask) {
    const small = tooSmall(r.brief);
    if (small) return say(small);
    if (!Object.keys(r.brief.topics).length) return say("That would leave no topics to look at. Which one matters most?");
    return change(r.brief, r.note);
  }
  if (!plan.chosen.length && !NO_PLAN_NEEDED.has(r.ask)) return say(noPlan());
  if (r.ask === "cannot") return say(`My data can't pick out ${r.names.join(" or ")}, so I changed nothing. I can choose by topic, language or size.`);
  if (r.ask === "pay") {
    const a = plan.chosen.find(x => x.c.id === r.id), cap = Math.max(5000, Math.ceil((a || plan.chosen[0]).cost * 0.8 / 5000) * 5000);
    return say(`I can't set what a creator is paid, because the price is theirs. ${a ? `Creator ${r.id} costs ${rupees(a.cost)} here, a simulated price. Say "drop creator ${r.id}" to leave them out` : `Creator ${r.id} is not in this plan`}${a ? ", or" : ". You can"} say "nobody gets more than ${rupees(cap)}" to cap every creator.`);
  }
  if (r.ask === "whynot" || r.ask === "famous") {
    const id = r.id || plan.famous?.c.id;
    if (!id) return say("Tell me the creator's number and I'll price the swap.");
    const a = whyNot(data, plan, id);
    offer = a.offer || null;
    if (offer) idea = null; // the latest suggestion wins
    say(a.text + (a.offer ? " Shall I add them anyway?" : ""));
    return chips();
  }
  if (r.ask === "why") {
    const a = plan.chosen.find(x => x.c.id === r.id);
    if (!a) return reply(`Why not creator ${r.id}?`);
    if (r.cost) {
      const mine = a.cost / (a.views * a.posts), all = plan.chosen.map(x => x.cost / (x.views * x.posts)).sort((x, y) => x - y), rank = all.filter(x => x < mine).length + 1;
      return say(`Creator ${r.id} costs ${rupees(a.cost)} for ${a.posts > 1 ? "two posts" : "one post"}, or ${each(mine)} for each likely view. That is ${rank === 1 ? "the best rate" : rank === all.length ? "the dearest rate" : `number ${rank} of ${all.length} for value`} in this plan. The price is simulated, so get a real quote. Say "drop creator ${r.id}" and I'll move the money.`);
    }
    return say(explain(plan, a));
  }
  if (r.ask === "whatif") {
    if (!Object.keys(r.brief.topics).length) return say("That would leave nothing to plan with.");
    const small = tooSmall(r.brief), { failed } = honest(data, plan, r.brief, r.note);
    if (small || failed.length) return say(small || failed.join(" "));
    const p = makePlan(data, r.brief);
    if (!p.chosen.length) return say("Then no creator in my data would fit.");
    if (!plan.chosen.length) {
      idea = r; offer = null;
      say(`I would back ${plural(p.chosen.length, "creator")} with ${rupees(p.spent)}. You could ${sure(p.total)}. Shall I change the plan?`);
      return chips();
    }
    const kept = p.chosen.filter(a => plan.chosen.some(b => b.c.id === a.c.id)).length, more = p.spent - plan.spent;
    if (!more && kept === plan.chosen.length && kept === p.chosen.length) return say(`That is what the plan already does: ${plural(kept, "creator")} for ${rupees(p.spent)}. You can ${sure(p.total)}.`);
    idea = r; offer = null;
    const extra = more > 0 && p.total.mid > plan.total.mid ? ` Each extra view in the middle estimate would cost about ${each(more / (p.total.mid - plan.total.mid))}, against ${each(plan.spent / plan.total.mid)} a view now.` : "";
    say(`I would back ${plural(p.chosen.length, "creator")} with ${rupees(p.spent)}. You could ${sure(p.total)}, against at least ${count(plan.total.lo)} and a middle of ${count(plan.total.mid)} now. ${kept} of today's ${plan.chosen.length} would stay.${extra} Shall I change the plan?`);
    p.dropped.forEach(d => say(`Creator ${d.id}, whom you asked for, would not be in that plan. ${d.why}`));
    return chips();
  }
  if (r.ask === "target") {
    r.views ??= plan.total.mid * r.lift;
    const now = chance(plan.chosen, r.views), odds = now > 0.95 ? "very likely" : now < 0.05 ? "very unlikely" : `about ${Math.round(now * 10) || 1} in 10`;
    const start = `This plan's middle estimate is ${count(plan.total.mid)} views. The chance of ${count(r.views)} or more is ${odds}.`;
    if (now >= 0.5) return say(start);
    const p = budgetFor(data, plan.brief, r.views);
    if (!p) return say(`${start} Even five times the budget would not make it the likely result, so I would lower the target.`);
    idea = { brief: p.brief, note: ["raised the budget to reach your target"] }; offer = null;
    say(`${start} To make it an even chance I would need about ${rupees(p.brief.budget)}. Shall I change the plan?`);
    return chips();
  }
  if (r.ask === "flop") {
    const a = plan.chosen.find(x => x.c.id === r.id);
    if (!a) return say("That creator is not in the plan.");
    const rest = expect(plan.chosen.filter(x => x !== a)), floor = rest.mid + a.posts * 10 ** a.lo;
    return say(`If Creator ${a.c.id} does badly, about ${count(10 ** a.lo)} views a post, my middle estimate for the total would be about ${count(floor)}, against ${count(plan.total.mid)} now. ` +
      (a.posts > 1 ? "Pay for the first post, wait two weeks, then decide on the second." : `The money at stake is ${rupees(a.cost)}.`));
  }
  if (r.ask === "topic") {
    const on = plan.chosen.filter(a => a.topic === r.topic);
    if (!on.length) return say(`Nobody in this plan was picked for ${NAMES[r.topic]}.`);
    const fit = plan.brief.topics[r.topic];
    return say(`${plural(on.length, "creator")} of ${plan.chosen.length} ${on.length === 1 ? "is" : "are"} there for ${NAMES[r.topic]}, with ${rupees(on.reduce((s, a) => s + a.cost, 0))}. ` +
      `I judged it a ${fit >= 0.8 ? "strong" : fit >= 0.5 ? "fair" : "loose"} match to your goal${fit < 0.8 ? ", so those creators had to promise more views for the money" : ""}. Say "no ${NAMES[r.topic].split(" ")[0]}" to leave it out.`);
  }
  if (r.ask === "newproduct") return say("Press Start over on the plan and tell me about the new product. The creators who suit it will be different, so I would not bend this plan to fit.");
  if (r.ask === "fixedviews") return say(`I can't set views, only forecast them. ${r.id && plan.chosen.some(a => a.c.id === r.id) ? `For Creator ${r.id} I expect ${count(plan.chosen.find(a => a.c.id === r.id).views)} a post. ` : ""}To expect more in total, raise the budget, or give me a target such as "can we get 1 crore views?"`);
  if (r.ask === "agents") return say(agents(plan).map(([n, w]) => `${n}: ${w}`).join(" "));
  if (r.ask === "how") return say(`I looked at ${plan.pool.length.toLocaleString("en-IN")} creators who fit your goal. For each I forecast the next post, marked it down for a loose match or odd numbers, and then found the split of ${rupees(plan.brief.budget)} with the most expected value. No one gets more than ${Math.round(plan.brief.maxShare * 100)}% of the budget unless you ask for them by name.`);
  if (r.ask === "summary") {
    const top = plan.chosen[0], odd = plan.chosen.filter(a => a.doubtful).length;
    return say(`We would pay ${plural(plan.chosen.length, "creator")} ${rupees(plan.spent)} in total. We can ${sure(plan.total)}. ` +
      `The largest payment is ${rupees(top.cost)}. ${odd ? `${plural(odd, "creator")} need${odd === 1 ? "s" : ""} checking first. ` : ""}Prices are simulated, so real quotes come before any commitment. ${cautions(plan).join(" ")}`);
  }
  if (r.ask === "next") {
    const more = plan.missed.filter(a => !a.doubtful && options(a, plan.brief).length).slice(0, 3);
    if (!more.length) return say("Nobody else fits these limits.");
    return say(`Next in line: ${more.map(a => `Creator ${a.c.id} (${rupees(a.c.price)} a post, about ${count(a.views)} views)`).join("; ")}. Say "add creator ${more[0].c.id}" and I'll make room.`);
  }
  if (r.ask === "platform") return say("My data covers YouTube only, so I can't plan for other platforms. These creators may post elsewhere, but I have no numbers for that.");
  if (r.ask === "toosmall") return say(tooSmall(r.brief) || "That is too small to plan with.");
  if (r.ask === "dollars") return say(`The budget must be in rupees; I don't convert currencies. It is ${rupees(plan.brief.budget)} now. Say, for example, "make it ${rupees(plan.brief.budget * 0.8)}".`);
  if (r.ask === "howmuch") return say(`To what figure? It is ${rupees(plan.brief.budget)} now. Say, for example, "make it ${rupees(plan.brief.budget * 0.8)}" or "cut it by 20%".`);
  if (r.ask === "viewsplit") return say(`Likely views per post: ${plan.chosen.map(a => `Creator ${a.c.id} ${count(a.views)}`).join(", ")}. ${hits}`);
  if (r.ask === "languages") return say(`${r.names.map(titled).join(" and ")} creators are already allowed. This plan has ${plan.chosen.filter(a => r.names.includes(a.c.lang)).length || "none"}. Say "only ${r.names[0]}" if you want nobody else.`);
  if (r.ask === "total") return say(`In total, ${sure(plan.total)}. About one time in ten it should pass ${count(plan.total.hi)}. ${hits}`);
  if (r.ask === "split") return say(`${plan.chosen.map(a => `Creator ${a.c.id} ${rupees(a.cost)}${a.posts > 1 ? " for two posts" : ""}`).join(", ")}. That is ${rupees(plan.spent)} of ${rupees(plan.brief.budget)}, at simulated prices.`);
  if (r.ask === "engagement") return say("My data has views and followers, but no likes, comments or watch time, so I can't give an engagement rate. I do flag creators whose views look odd for their followers.");
  if (r.ask === "track") return say(`Compare each post's views with the range on this page. If Creator ${biggest().c.id}'s first post stays under ${count(10 ** biggest().lo)} after three months, my forecast for them was wrong. For sales, give each creator their own link or code.`);
  if (r.ask === "deal") return say("I don't negotiate or write contracts. You could use this plan to bargain: pay for one post first, and tie the next payment to the low end of that creator's range. If the prices don't work, tell me whom to drop.");
  if (r.ask === "indian") {
    const n = plan.chosen.filter(a => INDIAN.has(a.c.lang)).length;
    return say(`${n} of the ${plan.chosen.length} write titles in a way that suggests an Indian audience. That is a guess: my data has no country for a creator or their viewers.`);
  }
  if (r.ask === "audience") return say(`I can't see who watches them. I looked for topics those buyers are likely to watch: ${[...new Set(plan.chosen.map(a => NAMES[a.topic] || a.topic))].join(", ")}. Ask each creator for their own audience report before paying.`);
  if (r.ask === "equal") return say("I would not split it equally. Their prices and likely views differ too much, so an equal split buys fewer views. Name anyone you think is overpaid and I'll price the plan without them.");
  if (r.ask === "trend") {
    const keep = Math.round(data.trend_kept * 100), word = k => data.trends[k]?.[0] || "not measured";
    const list = r.topic ? [r.topic] : [...new Set(plan.chosen.map(a => a.topic))];
    return say(`${list.map(k => `${titled(NAMES[k])}: ${word(k)}`).join(". ")}. Trends fade: only about ${keep}% of a rise or fall lasted four weeks in my tests. So a cooling topic gets one post per creator, not two, and a trend alone never decides the plan.`);
  }
  if (r.ask === "restart") { say("Confirm on the plan that you want to start over."); $("#startover")?.click(); return $("#memo .confirm")?.scrollIntoView({ block: "start" }); }
  if (r.ask === "wait") {
    const first = firstRound(data, plan);
    say(verdict(plan, first).join(" ") + (first ? " Shall I switch to that plan?" : ""));
    if (first) { offer = null; idea = { brief: first.brief, note: ["cut the plan to a first round"], yes: "Yes, switch to it" }; chips(); }
    return;
  }
  if (r.ask === "fake") {
    const odd = plan.chosen.filter(a => a.doubtful);
    return say((odd.length ? `Check ${odd.map(a => `Creator ${a.c.id} (${doubts(a)[0]})`).join("; ")}. ` : "Nobody in this plan has a pattern I would question. ") + "I look for sudden follower jumps, lost views and unusual views per follower. I can't prove that an audience is real, so ask for their own audience report before paying.");
  }
  if (r.ask === "range") return say(`Because views really do swing that much. In my tests, the top of a creator's range was typically ${Math.round(data.test.typical_range_times)} times the bottom, and ${Math.round(data.test.inside_80 * 100)}% of posts landed inside. Say "play it safer" for steadier creators.`);
  if (r.ask === "topics") return say(`I don't have that topic. This plan uses ${names([...new Set(plan.chosen.map(a => a.topic))])}. Tell me which of those to leave out.`);
  if (r.ask === "rate" && r.each) return say(`For each likely view, at simulated prices: ${plan.chosen.map(a => `Creator ${a.c.id} ${each(a.cost / (a.views * a.posts))}`).join(", ")}.`);
  if (r.ask === "rate") return say(`About ${each(plan.spent / plan.total.mid)} for each view in the middle estimate, at simulated prices. I stop buying above ₹${plan.brief.maxPerView} a view.`);
  if (r.ask === "when") return say("My forecasts count views about three months after a post, so judge the plan then. I have not tested how fast views arrive.");
  if (r.ask === "sales") return say("I can't predict sales, downloads or sign-ups. My data has only views. Give each creator their own link or code, and compare results per rupee after the first posts.");
  if (r.ask === "content") return say("I choose whom to pay and on which topic. I have not tested what they should say or when they should post, so I would leave that to the creator.");
  if (r.ask === "moreon") {
    const a = plan.chosen.find(x => x.c.id === r.id);
    if (!a) return reply(`Why not creator ${r.id}?`);
    return say(a.posts === 2 ? `Creator ${r.id} already has two posts. I count a second post as worth three quarters of the first, so a third would buy less than another creator does.`
      : a.insisted ? `You asked for Creator ${r.id}, and creators added that way get one post.${a.doubtful ? ` Be careful: ${doubts(a)[0]}.` : a.trend === "cooling" ? " Be careful: their topic is cooling." : ""}`
      : a.doubtful ? `I would not. ${titled(doubts(a)[0])}, so I kept Creator ${r.id} to one test post.`
      : a.trend === "cooling" ? `I would wait. Their topic is cooling, so see how the first post does before paying for another.`
      : `A second post would cost about ${rupees(Math.round(a.c.price * 0.9 / 5000) * 5000)}, and I found better uses for that money among the others.`);
  }
  if (r.ask === "riskiest") {
    const a = plan.chosen.filter(x => x.doubtful).sort((x, y) => y.cost - x.cost)[0] || [...plan.chosen].sort((x, y) => (y.mid - y.lo) * y.cost - (x.mid - x.lo) * x.cost)[0];
    return say(`Creator ${a.c.id}, with ${rupees(a.cost)} at stake. A bad result would be ${count(10 ** a.lo)} views a post, against the ${count(a.views)} I expect.${doubts(a).length ? " What worries me: " + doubts(a).join("; ") + "." : ""} Say "drop creator ${a.c.id}" and I'll move the money.`);
  }
  if (r.ask === "undo") return history.length || approved ? undo() : say("This is the first version, so there is nothing to undo.");
  if (r.ask === "thanks") return say("Good. Approve the plan when you're ready, or keep pushing back.");
  if (r.ask === "unknown") return say("My data has no gender or age for creators or their viewers, so I won't guess. I can choose by topic, language or size.");
  if (r.ask === "expensive") return reply(`What if I had ${rupees(Math.round(plan.brief.budget * 0.7 / 5000) * 5000)}?`);
  if (r.ask === "case") {
    const m = mostFollowed(data, plan), best = [...plan.chosen].sort((a, b) => b.views * b.posts / b.cost - a.views * a.posts / a.cost)[0];
    return say(`The strongest single pick is Creator ${best.c.id}: ${count(best.views)} expected views a post for ${rupees(best.c.price)}. ` +
      (m.total.mid ? `Paying the most-followed creators instead has a middle estimate of ${count(m.total.mid)} views, against ${count(plan.total.mid)} here. ` : "") + "The weak points are listed under \"How sure, and why\". Which creator bothers you most?");
  }
  if (r.ask === "unspent") return say(plan.left >= 5000 ? `${rupees(plan.left)} is unspent, because the next best options cost more than ₹${plan.brief.maxPerView} a view or break a limit. Say "spend it all" to override me.` : "Nothing meaningful is left: the plan uses the budget.");
  if (r.ask === "names") return say("Names are removed and creators are numbered, but someone with the source data could match the figures back to channels. Nobody has been contacted. The project team holds the list that links each number to a channel.");
  if (r.ask === "prices") return say("The prices are simulated from each creator's followers and usual views. Nobody has quoted them. Get real quotes, then tell me to drop anyone who costs too much.");
  if (r.ask === "assumptions") return say(assumptions(plan) + ` I kept any one creator to ${Math.round(plan.brief.maxShare * 100)}% of the budget and the plan to ${plan.brief.maxCreators} creators, except where you asked for someone by name.`);
  if (r.ask === "followed") {
    const m = mostFollowed(data, plan);
    if (!m.picks.length) return say("None of the most-followed creators fits this budget.");
    return say(`Buying the most-followed creators who suit this goal would get ${plural(m.picks.length, "creator")} for ${rupees(m.spent)} with a middle estimate of ${count(m.total.mid)} views. This plan's is ${count(plan.total.mid)} for ${rupees(plan.spent)}.`);
  }
  if (r.ask === "sure") return say(wrong(plan).slice(-1)[0] + ` For this plan, that means ${count(plan.total.lo)} to ${count(plan.total.hi)} views.`);
  return guess(text);
}

function help() {
  if (!plan.chosen.length) return `I didn't follow that. ${noPlan()}`;
  const topics = [...new Set(plan.chosen.map(a => a.topic))].filter(k => k !== "any");
  const examples = [`"cut the budget to ${rupees(Math.round(plan.brief.budget * 0.6 / 5000) * 5000)}"`, topics.length > 1 && `"no ${NAMES[topics.at(-1)].split(" ")[0]}"`,
    `"drop creator ${plan.chosen.at(-1).c.id}"`, `"can we get ${count(plan.total.mid * 1.5)} views?"`].filter(Boolean);
  return `I didn't follow that. Try ${examples.join(", ")} or "who is the riskiest?"`;
}
// The rules found nothing, so ask the trained reader. It answers a clear question, and offers choices for the rest.
async function guess(text) {
  const slow = setTimeout(() => say("One moment, I'm reading that more closely."), 700);
  const m = await meaning("replies", text);
  clearTimeout(slow);
  if (!m) return say("My extra sentence reader isn't available, so I can only follow simpler wording. " + help());
  const [first] = m.list, [kind, act] = m.acts[first.name];
  if (first.name === "other") return say(help());
  if (first.name === "approve" && first.p >= 0.35) {
    const odd = plan.chosen.filter(a => a.c.check.length).map(a => `Creator ${a.c.id}`);
    return say(`Say "approve" when you are happy with the plan. Then get real quotes${odd.length ? ` and check ${and(odd)}` : ""}. I don't contact or pay anyone.`);
  }
  if (kind === "?" && first.p >= 0.35) { say(`I took that as "${act}"`); return reply(act, true); }
  const some = m.list.filter(x => x.name !== "other").slice(0, 3).map(x => m.acts[x.name][1]);
  say("I'm not sure what you meant. Is it one of these?");
  showChips([...some.map(t => el("button", { type: "button", textContent: t, onclick: () => { chips(); reply(t); } })),
    el("button", { type: "button", textContent: "None of these", onclick: () => { chips(); say(help()); } })]);
  guessed = true;
}

function invalid(on) {
  for (const [k, v] of [["aria-invalid", "true"], ["aria-describedby", "error"]]) on ? $("#goal").setAttribute(k, v) : $("#goal").removeAttribute(k);
}

// Planning blocks the page for a moment, so say so and let it paint first.
async function begin(text) {
  const go = $("#draft");
  if (go.disabled) return;
  Object.assign(go, { disabled: true, textContent: "Drafting…" });
  try { await new Promise(r => setTimeout(r, 30)); await draft(text); }
  finally { Object.assign(go, { disabled: false, textContent: "Draft the plan" }); }
}
async function draft(text) {
  fail(""); invalid(false);
  begun = true; // a goal typed while creators.json loads wins over the saved plan
  try { await loaded; } catch { return noData(); }
  let b = answer(pending, text), hint = null;
  // A product the rules don't know: the chat model names the topics its buyers watch. The budget is always read by the rules.
  if (HOME && !b.understood) {
    $("#ask").textContent = "One moment, I'm working out who would buy that."; $("#ask").hidden = false;
    for (const id of ["#title", "#lead", "#examples"]) $(id).hidden = true; // the wait is the heading, as a question would be
    const got = pending?.hint || goalFrom(await askModel({ kind: "goal", text: b.goal }));
    hint = got;
    if (plan) return;
    $("#ask").hidden = true;
    if (got) b = { ...b, topics: { ...b.topics, ...got.topics }, avoid: [...new Set([...b.avoid, ...got.avoid])], understood: true };
  }
  const q = question(b, b.understood && b.budget && smallest(data, b) || undefined), ask = $("#ask"), hints = $("#hints");
  hints.replaceChildren();
  if (q) {
    pending = { goal: b.goal, need: q.need, hint };
    Object.assign($("#said"), { textContent: `You said: “${b.goal}”`, hidden: !b.goal });
    for (const id of ["#title", "#lead", "#examples"]) $(id).hidden = true;
    ask.textContent = q.text; ask.hidden = false; $("#goal").value = ""; $("#goal").placeholder = "Your answer"; $("#goal").focus();
    if (q.need === "goal") suggest(b.goal);
    return;
  }
  plan = makePlan(data, b);
  $("#start").hidden = true; $("#memo").hidden = false; $("#reply-form").hidden = false; $("#skip-reply").hidden = false;
  draw(); scrollTo(0, 0); focusHeadline();
}
async function suggest(goal) {
  const m = await meaning("products", goal.replace(/[₹\d,.]+|\b(rs|inr|lakhs?|crores?|budget)\b/gi, " "));
  if (pending?.goal !== goal) return;
  if (!m) return fail("I couldn't load my sentence reader, so I can't suggest a product type. Say what it is in your own words.");
  $("#hints").replaceChildren(...m.list.slice(0, 4).map(x => el("button", { type: "button", textContent: titled(NAMES[x.name]), onclick: () => begin(NAMES[x.name]) })));
}
// Bring back the saved plan. If it can't be read or planned, the start page stays.
loaded.then(() => {
  const s = load(storage());
  if (!s || begun) return;
  try { history = s.history.map(b => makePlan(data, b)); plan = makePlan(data, s.brief); }
  catch { history = []; plan = undefined; return forget(storage()); }
  approved = s.approved === true && s.signature === signature(plan) && plan.chosen.length > 0;
  $("#start").hidden = true; $("#memo").hidden = false; $("#reply-form").hidden = false; $("#skip-reply").hidden = false;
  draw(s.approved && !approved ? "Your saved plan has changed since you approved it, so please approve it again." : "This is your saved plan, as you left it.");
  focusHeadline();
}, () => {});
$("#sends").hidden = !HOME; // said before anything can be sent
$("#goal-form").addEventListener("submit", e => { e.preventDefault();
  if ($("#goal").value.trim()) return begin($("#goal").value);
  fail(pending ? "Type your answer first." : "Type what you are launching and your budget, for example: a sunscreen for college students, ₹10 lakh.");
  invalid(true); $("#goal").focus();
});
$("#goal").addEventListener("input", () => { if ($("#goal").ariaInvalid && $("#goal").value.trim()) { fail(""); invalid(false); } });
$("#goal").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#goal-form").requestSubmit(); } });
document.querySelectorAll("[data-goal]").forEach(b => b.addEventListener("click", () => { pending = null; begin(b.dataset.goal); }));
$("#reply-form").addEventListener("submit", e => { e.preventDefault(); const t = $("#reply").value; $("#reply").value = ""; hear(t); });
// On a computer, fetch the reader early. On a phone, wait until a sentence needs it: it is a 50 MB download.
if (matchMedia("(pointer: fine)").matches && !navigator.connection?.saveData) loaded.then(() => setTimeout(() => wake().catch(() => {}), 1500), () => {});
// Keyboard focus must not end up behind the pinned reply bar.
addEventListener("focusin", e => {
  const bar = $("#reply-form");
  if (bar.hidden || bar.contains(e.target) || !e.target.matches(":focus-visible")) return;
  requestAnimationFrame(() => {
    const over = e.target.getBoundingClientRect().bottom - bar.getBoundingClientRect().top;
    if (over > 0) scrollBy({ top: Math.min(over + 8, e.target.getBoundingClientRect().top), behavior: "instant" });
  });
});
// A link to a card inside the folded list has to open the list before the browser jumps to it.
addEventListener("click", e => {
  const id = e.target.closest?.('a[href^="#c"]')?.hash;
  if (id && $("#rest " + id)) $("#rest").open = true;
});
addEventListener("beforeprint", () => document.querySelectorAll("#memo details").forEach(d => { d.open = true; }));
