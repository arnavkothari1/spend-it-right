import assert from "node:assert/strict";
import test from "node:test";
import { ask, checked, figures, goalFrom, grounded } from "../app/colleague.js";
import { messages, parse } from "../server/worker.js";

const facts = "Creator 0110: paid ₹2,40,000 for 1 post. Count on at least 41 lakh views (a 9 in 10 chance), with a middle estimate of 86 lakh views.";
test("an answer with a figure that is not in the plan is thrown away", () => {
  assert.ok(grounded("At least 41 lakh views, and Creator 0110 costs ₹2,40,000.", facts));
  assert.ok(grounded("Creator 0110 costs 2.4 lakh.", facts));
  for (const said of ["Expect 50 lakh views.", "Expect 86 crore views.", "Creator 0999 is better.", "That is 24% of the budget."]) assert.ok(!grounded(said, facts), said);
  const got = checked({ commands: [], say: "You will get 90 lakh views." }, "will it work?", facts);
  assert.equal(got, null);
});
test("a change may only use figures the manager gave or can see", () => {
  assert.deepEqual(checked({ commands: ["change the budget to 6 lakh"], say: "" }, "make it ₹6,00,000", facts).commands, ["change the budget to 6 lakh"]);
  assert.equal(checked({ commands: ["change the budget to 7 lakh"], say: "" }, "make it a bit smaller", facts), null);
  assert.equal(checked({ commands: ["drop creator 0999"], say: "" }, "drop the odd one", facts), null);
});
test("asking what a change would do is kept apart from asking for it", () => assert.equal(checked({ asking: true, commands: ["play it safer"] }, "should we be safer?", facts).asking, true));
test("the model can't claim to have acted", () => assert.equal(checked({ commands: [], say: "I have dropped them." }, "hm", facts), null));
test("goals use known topics and our weights", () => {
  assert.deepEqual(goalFrom({ product: "pet camera", strong: ["pets", "crypto"], fair: ["tech"], avoid: [] }).topics, { tech: 0.5, pets: 1 });
  assert.equal(goalFrom({ product: "", strong: ["pets"] }), null);
  assert.equal(goalFrom(null), null);
});
test("answers are found inside thinking and code fences", () => {
  assert.deepEqual(parse({ response: '<think>{no}</think>```json\n{"commands":[]}\n```' }), { commands: [] });
  assert.deepEqual(parse({ choices: [{ message: { content: '{"say":"a"}' } }] }), { say: "a" });
  assert.equal(parse("sorry"), null);
});
test("what is sent is cut to size", () => assert.ok(JSON.stringify(messages({ kind: "reply", text: "x".repeat(9999), facts: "y".repeat(99999), talk: [] })).length < 13000));
test("no address, or a dead one, means no model", async () => {
  assert.equal(await ask({}, 100, ""), null);
  assert.equal(await ask({}, 500, "http://127.0.0.1:9"), null);
});
test("figures keep their unit", () => assert.deepEqual(figures("₹6,00,000, 8 lakhs and creator 0110"), ["600000", "8 lakh", "0110"]));
test("a mistyped creator number is not swapped for a look-alike", () => {
  assert.equal(checked({ commands: ["replace creator 0110 with creator 0280"] }, "2110 is too costly", facts + " Creator 0280."), null);
  assert.ok(checked({ commands: ["drop creator 0110"] }, "0110 is too costly", facts));
  assert.ok(checked({ commands: ["drop creator 0110"] }, "drop the costliest", facts));
});
test("half may be written as 50%", () => assert.ok(checked({ asking: true, commands: ["cut the budget by 50%"] }, "what about spending half?", facts)));
test("offers to do what the page cannot are thrown away", () => {
  for (const say of ["Sure, we can add a hashtag.", "We can include tracking metrics.", "I'll review the payments.", "Only 50k views were observed."]) assert.equal(checked({ commands: [], say }, "hm 50k", facts), null, say);
  assert.ok(checked({ commands: [], say: "This planner cannot do that. Ask each creator directly." }, "add a hashtag", facts));
});
