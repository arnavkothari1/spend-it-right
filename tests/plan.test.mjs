import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { cautions, chance, choose, count, expect, honest, makePlan, options, smallest, whyNot } from "../app/engine.js";
import { money, question, readGoal, readReply } from "../app/reader.js";

const data = JSON.parse(fs.readFileSync(new URL("../app/creators.json", import.meta.url)));
const goal = readGoal("We are launching a sunscreen for college students and we have ₹10 lakh.");
const plan = makePlan(data, goal);

test("money is read in Indian and plain forms", () => {
  for (const [s, n] of [["₹10 lakh", 1e6], ["Cut the budget to ₹6,00,000", 6e5], ["Rs 50k", 5e4], ["1.5 crore", 15e6], ["budget of 250000", 25e4], ["for students", null], ["only 4 creators", null]])
    assert.equal(money(s), n, s);
});
test("the example goal needs no question; vague ones get exactly one", () => {
  assert.equal(question(goal), null);
  assert.equal(question(readGoal("sunscreen for students")).need, "budget");
  assert.equal(question(readGoal("we have ₹5 lakh")).need, "goal");
});
test("plan stays within budget, head count and per-creator limits", () => {
  for (const text of ["", "cut the budget to ₹6,00,000", "play it safer", "smaller creators only", "only 3 creators", "only hindi", "spend it all", "avoid comedy"]) {
    const b = text ? readReply(text, goal).brief : goal, p = makePlan(data, b);
    assert.ok(p.spent <= b.budget, text);
    assert.ok(p.chosen.length <= b.maxCreators, text);
    assert.equal(new Set(p.chosen.map(a => a.c.id)).size, p.chosen.length);
    for (const a of p.chosen) assert.ok(a.cost <= b.budget * (a.doubtful ? 0.1 : b.maxShare), text);
    if (p.chosen.length) assert.ok(p.total.lo <= p.total.mid && p.total.mid <= p.total.hi);
  }
});
test("the budget choice is exact on small cases", () => {
  const list = plan.pool.slice(0, 9), b = { ...goal, budget: 200000, maxCreators: 3, maxPerView: 1e9 };
  let best = 0;
  const go = (i, left, k, v) => { best = Math.max(best, v); if (i < list.length && k) { go(i + 1, left, k, v); for (const o of options(list[i], b)) if (o.cost <= left) go(i + 1, left - o.cost, k - 1, v + o.worth); } };
  go(0, b.budget, 3, 0);
  const got = choose(list, b).reduce((s, a) => s + a.worth * (a.posts === 2 ? 1.75 : 1), 0);
  assert.ok(Math.abs(got - best) < 1e-6 * best);
});
test("changing the model's predictions changes the plan", () => {
  const d = structuredClone(data), id = plan.chosen[0].c.id, c = d.creators.find(x => x.id === id);
  for (const k in c.next) c.next[k] = c.next[k].map(v => v - 2);
  assert.ok(!makePlan(d, goal).chosen.some(a => a.c.id === id));
});
test("trend and audit verdicts change the plan", () => {
  const two = plan.chosen.find(a => a.posts === 2);
  const cooling = structuredClone(data); cooling.trends[two.topic] = ["cooling", -0.2];
  assert.ok((makePlan(cooling, goal).chosen.find(a => a.c.id === two.c.id)?.posts ?? 0) < 2);
  const odd = structuredClone(data); odd.creators.find(c => c.id === two.c.id).check = [["drop", 1]];
  assert.ok((makePlan(odd, goal).chosen.find(a => a.c.id === two.c.id)?.cost ?? 0) <= goal.budget * 0.1);
});
test("push-back is understood", () => {
  const id = plan.chosen[0].c.id;
  assert.deepEqual(readReply(`drop creator ${+id}`, goal).brief.without, [id]);
  assert.ok(!makePlan(data, readReply(`drop creator ${id}`, goal).brief).chosen.some(a => a.c.id === id));
  assert.equal(readReply("cut it by 40%", goal).brief.budget, 600000);
  assert.equal(readReply("Why not this creator?", goal).ask, "famous");
  assert.equal(readReply("approve", goal).approve, true);
  assert.equal(readReply("banana", goal).unclear, true);
  assert.ok(readReply("no comedy please", goal).brief.avoid.includes("comedy"));
});
test("why-not prices the swap and the offered creator can be added", () => {
  const w = whyNot(data, plan, plan.missed.find(a => a.c.price < 200000).c.id);
  assert.ok(w.offer && w.alt.chosen.some(a => a.c.id === w.offer) && w.alt.spent <= goal.budget);
});
test("the app file holds no names, titles, video ids or exact follower counts", () => {
  const keys = new Set(data.creators.flatMap(c => Object.keys(c)));
  assert.deepEqual([...keys].sort(), ["check", "followers", "id", "lang", "n", "next", "price", "share", "usual"].sort());
  for (const c of data.creators) assert.match(String(c.followers), /^[1-9]\d?0*$/);
});
test("the minimum budget comes from the data", () => {
  const min = smallest(data, goal);
  assert.ok(makePlan(data, { ...goal, budget: min }).chosen.length);
  assert.equal(makePlan(data, { ...goal, budget: min - 5000 }).chosen.length, 0);
});
test("a creator who cannot be added is never reported as added", () => {
  const ask = t => { const r = readReply(t, plan.brief, plan.chosen.map(a => a.c.id)); return honest(data, plan, r.brief, r.note); };
  const none = ask("add creator 9999");
  assert.deepEqual([none.notes, none.brief.must], [[], []]); assert.match(none.failed[0], /don't have a Creator 9999/);
  const avoided = data.creators.find(c => c.share.comedy), brief = { ...goal, avoid: [...goal.avoid, "comedy"] };
  const no = honest(data, makePlan(data, brief), { ...brief, must: [avoided.id] }, [`added Creator ${avoided.id} because you asked`]);
  assert.deepEqual(no.notes, []); assert.match(no.failed[0], /avoids/);
  const swap = ask(`swap ${plan.chosen[0].c.id} for creator 9999`);
  assert.deepEqual([swap.notes, swap.brief], [[], plan.brief]);
  const id = plan.missed.find(a => a.c.price < 2e5).c.id, some = ask(`add creator ${id} and creator 9999`);
  assert.deepEqual([some.brief.must, some.notes, some.failed.length], [[id], [`made sure Creator ${id} is in`], 1]);
});

test("an insisted creator may pass a limit but not the budget, and the plan says which", () => {
  const brief = { ...readGoal("sunscreen for college students, ₹10 lakh"), maxPay: 20000 };
  const dear = makePlan(data, brief).pool.filter(a => a.c.price > 20000 && a.c.price <= brief.budget).sort((x, y) => y.c.price - x.c.price)[0];
  const plan = makePlan(data, { ...brief, must: [dear.c.id] });
  assert.ok(plan.chosen.some(a => a.c.id === dear.c.id) && plan.spent <= brief.budget);
  assert.match(cautions(plan).join(" "), new RegExp(`Creator ${dear.c.id}.*above your limit of ₹20,000`));
  assert.deepEqual(cautions(makePlan(data, brief)), []);

  const cut = makePlan(data, { ...brief, budget: dear.c.price - 5000, must: [dear.c.id] });
  assert.ok(cut.spent <= cut.brief.budget && !cut.chosen.some(a => a.c.id === dear.c.id));
  assert.match(cautions(cut).join(" "), new RegExp(`Creator ${dear.c.id}, but they are not in this plan.*more than is left`));
});

test("the figure to count on is rounded down, so the 9 in 10 claim holds", () => {
  for (const chosen of [plan.chosen, plan.chosen.slice(0, 3)]) {
    const { lo, mid } = expect(chosen);
    assert.ok(lo < mid && chance(chosen, lo) >= 0.9);
    assert.equal(count(lo), count(Number(lo.toPrecision(2))));
  }
});
