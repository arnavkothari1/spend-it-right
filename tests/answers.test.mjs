import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { explain, firstRound, makePlan, nextSteps, verdict } from "../app/engine.js";
import { readGoal, readReply, yesNo } from "../app/reader.js";
import { forget, load, save } from "../app/saved.js";

const data = JSON.parse(fs.readFileSync(new URL("../app/creators.json", import.meta.url)));
const goal = readGoal("We are launching a sunscreen for college students and we have ₹10 lakh.");
const plan = makePlan(data, goal), order = plan.chosen.map(a => a.c.id);

test("a doubt about going ahead is read as a doubt and changes nothing", () => {
  for (const t of ["is this a good idea or should I wait", "Should we wait?", "is it worth it?", "should I approve this?"])
    assert.deepEqual(readReply(t, goal, order), { ask: "wait" }, t);
  assert.equal(readReply("convince me", goal, order).ask, "case");
  assert.equal(readReply("why creator " + order[1] + "? the range looks huge", goal, order).ask, "why");
});
test("the doubt is answered with the downside, the smaller round and a recommendation", () => {
  const first = firstRound(data, plan), text = verdict(plan, first).join(" ");
  assert.ok(first.spent < plan.spent);
  assert.match(text, /one time in ten.*smaller step.*My recommendation: take that first round/);
  assert.match(verdict(plan, null).join(" "), /My recommendation: get real quotes/);
});
test("why a creator is short: why chosen and price against the rest", () => {
  const text = explain(plan, { ...plan.chosen[1], trend: "steady", c: { ...plan.chosen[1].c, check: [] } });
  assert.match(text, /match to your goal.*for each likely view.*cheaper per view/);
  assert.equal(text.split(/\. (?=[A-Z])/).length, 2);
});
test("next steps name flagged creators only when there are some", () => {
  const clean = { ...plan, chosen: plan.chosen.map(a => ({ ...a, c: { ...a.c, check: [] } })) };
  assert.doesNotMatch(nextSteps(clean).join(" "), /check|flag/i);
  clean.chosen[0].c.check = [["drop", 1]];
  assert.match(nextSteps(clean).join(" "), new RegExp(`Before paying Creator ${order[0]}, check why they lost`));
});

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k), m }; };
test("a saved plan comes back the same, and start over clears it", () => {
  const s = memory();
  assert.ok(save(s, { brief: goal, history: [goal], approved: true }));
  const back = load(s);
  assert.deepEqual([back.brief, back.history, back.approved], [goal, [goal], true]);
  forget(s);
  assert.equal(load(s), null);
});
test("unavailable or damaged storage is ignored", () => {
  const no = () => { throw new Error("blocked"); };
  for (const s of [null, { getItem: no, setItem: no, removeItem: no }]) {
    assert.equal(load(s), null); assert.equal(save(s, {}), false); forget(s);
  }
  const s = memory();
  for (const bad of ["{", "null", "[]", '{"v":1}', JSON.stringify({ v: 1, brief: { ...goal, budget: "lots" }, history: [] }),
    JSON.stringify({ v: 1, brief: { ...goal, budget: 1e15 }, history: [] }), JSON.stringify({ v: 1, brief: goal, history: [{}] })]) {
    s.m.set("spend-it-right.plan", bad);
    assert.equal(load(s), null, bad);
  }
});

test("only a whole reply accepts or turns down a suggestion", () => {
  for (const t of ["yes", " Yes! ", "ok", "okay", "sure", "please", "do it", "go ahead", "go", "add them", "add her", "add him", "yes please add them", "Yes, change it",
    "yes, go ahead and add them", "yes, go for it", "go for it", "ok sounds good", "yes, add them anyway", "yes, do that", "yes change the plan", "yes, show me that plan"])
    assert.equal(yesNo(t), "yes", t);
  for (const t of ["no", "No.", "nope", "no thanks", "no, thank you", "No, keep the plan"]) assert.equal(yesNo(t), "no", t);
  for (const t of ["add creator 0456", "okay but cut the budget to 6 lakh", "go with 5 creators", "no comedy", "no more than 1 lakh each", "yesterday", "nothing", ""])
    assert.equal(yesNo(t), null, t);
});
test("a creator asked for by name is not said to be held to one post for cooling", () => {
  const a = { ...plan.chosen[0], insisted: true, posts: 1, trend: "cooling" };
  const text = explain(plan, a);
  assert.match(text, /You asked for this creator.*cooling, so be careful.*because you asked for them/);
  assert.doesNotMatch(text, /so I kept this/);
  assert.match(explain(plan, { ...a, insisted: false }), /so I kept this to one post/);
});
