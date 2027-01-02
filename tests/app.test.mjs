import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { answer, readReply, yesNo } from "../app/reader.js";

// Just enough of a page for app.js to run: it keeps text, children and handlers, and draws nothing.
class Node {
  constructor(tag = "") { Object.assign(this, { tag, kids: [], handlers: {}, style: {}, value: "", hidden: false, text: "" }); this.classList = { add() {}, remove() {} }; }
  set textContent(t) { this.text = String(t); this.kids = []; }
  get textContent() { return this.text + this.kids.map(k => typeof k === "string" ? k : k.textContent).join(""); }
  get children() { return this.kids; }
  get firstChild() { return { remove: () => this.kids.shift() }; }
  append(...k) { this.kids.push(...k); }
  replaceChildren(...k) { this.text = ""; this.kids = k; }
  replaceWith(n) { for (const p of walk(root)) { const i = p.kids.indexOf(this); if (i >= 0) p.kids[i] = n; } }
  addEventListener(name, f) { this.handlers[name] = f; }
  contains() { return false; }
  setAttribute() {}
  removeAttribute() {}
  focus() {}
  scrollIntoView() { scrolled.push(this); }
  click() { this.onclick?.(); }
  getBoundingClientRect() { return { top: 0, bottom: 0 }; }
}
const scrolled = [], byId = {}, root = new Node();
function* walk(n) { yield n; for (const k of n.kids) if (typeof k !== "string") yield* walk(k); }
const find = s => {
  if (s.startsWith("#memo ")) return [...walk(find("#memo"))].find(n => s === "#memo h1" ? n.tag === "h1" : n.className === s.slice(7)) || (s === "#memo h1" ? new Node() : null);
  if (s === "#startover") return [...walk(root)].find(n => n.id === "startover") || null;
  if (s === ".done" || s === ".done button") return new Node();
  if (!byId[s]) root.append(byId[s] = new Node());
  return byId[s];
};
const data = JSON.parse(fs.readFileSync(new URL("../app/creators.json", import.meta.url)));
Object.assign(globalThis, {
  document: { querySelector: find, querySelectorAll: () => [], createElement: t => new Node(t), activeElement: null },
  innerHeight: 800, fetch: async () => ({ json: async () => data }), matchMedia: () => ({ matches: false }),
  getComputedStyle: () => ({ position: "static" }), addEventListener() {}, scrollTo() {}, location: { reload() {} },
});
await import("../app/app.js");

const submit = async (form, box, text) => { find(box).value = text; await find(form).handlers.submit({ preventDefault() {} }); };
await submit("#goal-form", "#goal", "We are launching a sunscreen for college students and we have ₹10 lakh.");
const say = async text => { find("#talk").replaceChildren(); await submit("#reply-form", "#reply", text); await new Promise(r => setTimeout(r, 50)); return find("#talk").kids.slice(1).map(k => k.textContent).join(" "); };
const memo = () => find("#memo").textContent;
const chips = () => find("#chips").kids.map(k => k.textContent);
const press = label => [...walk(root)].find(n => n.tag === "button" && n.textContent === label).onclick();

test("a change that alters nothing says so and leaves approval and undo alone", async () => {
  await say("approve");
  assert.match(await say("any language"), /Nothing changed/);
  assert.match(memo(), /Approved\./);
  assert.doesNotMatch(memo(), /Undo last change/);
});
test("changing an approved plan says the approval was withdrawn", async () => {
  assert.match(await say("cut the budget to 6 lakh"), /approval was withdrawn/i);
  assert.match(memo(), /approval was withdrawn/i);
});
test("the help examples come from the current plan", async () => {
  const text = await say("purple elephants dancing");
  assert.match(text, /₹3,60,000.*drop creator \d{4}.*can we get/);
});
test("an unrelated message says the pending offer was set aside", async () => {
  assert.match(await say("should I wait?"), /switch to that plan/);
  assert.deepEqual(chips(), ["Yes, switch to it", "No, keep the plan"]);
  assert.match(await say("who is the riskiest?"), /set my earlier suggestion aside/);
});
test("pay for one creator can't be set, and the reply offers what can", async () => {
  const id = /drop creator (\d{4})/.exec(await say("purple elephants dancing"))[1];
  assert.match(await say(`pay creator ${id} less`), /can't set what a creator is paid.*drop creator.*nobody gets more than/);
  assert.match(await say("only marathi creators"), /can't pick out Marathi creators/);
});
test("the stated topics cover every creator who gets money", async () => {
  const { NAMES } = await import("../app/engine.js");
  const text = await say("what did you assume?");
  for (const [, id] of memo().matchAll(/Creator (\d{4})/g)) {
    const why = await say(`why creator ${id}?`), topic = Object.values(NAMES).find(n => why.includes(`through ${n},`));
    if (topic) assert.ok(text.includes(topic.split(" ")[0]), topic);
  }
});
test("typed start over brings the confirm buttons into view", async () => {
  scrolled.length = 0;
  await say("start over");
  assert.equal(scrolled.at(-1).className, "confirm");
});
// The chat model is stubbed: nothing here reaches the hosted server.
const model = async (reply, run) => {
  const real = globalThis.fetch;
  globalThis.fetch = async (url, o) => ({ ok: true, json: async () => reply(JSON.parse(o.body)) });
  try { await run(); } finally { globalThis.fetch = real; }
};
test("the chat model gets the plan's facts, and its answer sets an earlier suggestion aside", async () => {
  await say("should I wait?");
  let sent;
  await model(q => (sent = q, { commands: [], say: "That depends on your quotes." }), async () => {
    assert.match(await say("hmm, not sure about this"), /depends on your quotes.*set my earlier suggestion aside/);
  });
  assert.match(sent.facts, /Goal: .*About one time in ten it passes.*I looked for creators/s);
});
test("an answer that arrives after a newer action is dropped", async () => {
  let release;
  const held = new Promise(r => { release = r; });
  await model(() => held, async () => {
    await say("purple elephants dancing");
    find("#reply").value = "undo"; find("#reply-form").handlers.submit({ preventDefault() {} });
    find("#talk").replaceChildren();
    release({ commands: ["play it safer"], say: "Done that." });
    await new Promise(r => setTimeout(r, 50));
    assert.equal(find("#talk").kids.length, 1);
    assert.match(find("#talk").textContent, /I didn't act on “purple elephants dancing”.*Send it again/);
    assert.equal(find("#busy").textContent, "");
  });
});
test("a button press that overtakes a typed message says the message was dropped", async () => {
  let release;
  await say("cut the budget by 10%"); // so there is something to undo
  await model(() => new Promise(r => release = r), async () => {
    await say("purple elephants dancing");
    press("Undo last change");
    find("#talk").replaceChildren();
    release(null);
    await new Promise(r => setTimeout(r, 50));
    assert.match(find("#talk").textContent, /I didn't act on “purple elephants dancing”/);
  });
});
test("a dropped message is not mentioned when nothing was lost", async () => {
  for (const next of ["start over", "purple elephants dancing"]) {
    const release = [];
    await model(() => new Promise(r => release.push(r)), async () => {
      await say("purple elephants dancing");
      find("#reply").value = next; find("#reply-form").handlers.submit({ preventDefault() {} });
      await new Promise(r => setTimeout(r, 50));
      find("#talk").replaceChildren();
      release[0](null);
      await new Promise(r => setTimeout(r, 50));
      assert.doesNotMatch(find("#talk").textContent, /didn't act/, next);
      release[1]?.(null);
      await new Promise(r => setTimeout(r, 50));
    });
  }
});
// Last, because it leaves the plan empty.
test("an empty plan names its limits and answers instead of failing", async () => {
  await say("only creators under 500 followers");
  assert.match(memo(), /all of these limits: .*up to 500 followers/);
  assert.deepEqual(chips(), ["Creators of any size", "What if I had 50% more?", "Undo last change"]);
  for (const t of ["who is the riskiest?", "how sure are you?", "summarise this for my boss", "convince me", "should I wait?", "why creator 0001?", "purple elephants dancing"])
    assert.match(await say(t), /500 followers/, t);
  press("Creators of any size");
  assert.match(memo(), /Count on at least/);
});

test("a bare figure too big for a head count is rupees, never a clamped count", () => {
  const brief = answer(null, "sunscreen for college students 10 lakh");
  for (const [t, cap] of [["nobody gets more than 50000", 50000], ["pay nobody more than 1000", 1000], ["no creator should get more than 50,000", 50000]]) {
    const b = readReply(t, brief).brief;
    assert.deepEqual([b.maxPay, b.maxCreators], [cap, 10], t);
  }
  const b = readReply("we can't spend more than 500000", brief).brief;
  assert.deepEqual([b.budget, b.maxCreators], [500000, 10]);
});
test("a reply that only names the budget is not added to the quoted goal", () => {
  let pending = { goal: "sunscreen for students", need: "budget" };
  for (const t of ["500", "10 lakh", "our budget is ₹10,00,000"]) assert.equal(answer(pending, t).goal, pending.goal, t);
  assert.equal(answer(pending, "10 lakh, and no comedy").goal, "sunscreen for students. 10 lakh, and no comedy");
  assert.equal(yesNo("yes, switch to it"), "yes");
});
