import assert from "node:assert/strict";
import test from "node:test";
import { question, readGoal, readReply } from "../app/reader.js";

const brief = readGoal("sunscreen for college students 10 lakh"), order = ["0110", "0567", "1915"];
const say = t => readReply(t, brief, order);

test("goals in many words find a budget and a strongest topic", () => {
  for (const [text, budget, topic] of [
    ["We sell millet cookies for diabetic people, budget 5 lakh", 5e5, "food"], ["toothpaste mostly, ₹8L", 8e5, "health"],
    ["a budgeting app among first jobbers, 10 lakhs", 1e6, "money"], ["hum ek naya face wash launch kar rahe hain, 10 lakh", 1e6, "beauty"],
    ["an EV scooter in Bangalore with Rs 12,00,000", 12e5, "autos"], ["cotton bedsheets, 7 lakh", 7e5, "home"],
    ["our JEE test series Rs 10,00,000", 1e6, "study"], ["New biryani outlet. Rs 3,00,000", 3e5, "food"], ["ten lakh rupees for a new energy drink", 1e6, "food"],
    ["Handloom dupattas for Diwali, 6L", 6e5, "fashion"], ["a term life policy, ₹20,00,000", 2e6, "money"], ["Reusable water bottles 3-4 lakh", 4e5, "food"]]) {
    const b = readGoal(text);
    assert.equal(b.budget, budget, text); assert.equal(b.topics[topic], 1, text); assert.equal(question(b), null, text);
  }
});
test("what the data cannot separate is admitted", () => {
  assert.ok(readGoal("serum for men, 10 lakh").cannot.length);
  assert.equal(readGoal("I want more downloads for my app, 5 lakh").aim, "downloads");
});
test("a number of views is a target, not a budget", () => {
  assert.deepEqual(say("Can we get 1 crore views?"), { ask: "target", views: 1e7 });
  assert.equal(readGoal("sunscreen, I want 50 lakh views").budget, null);
});
test("budget changes in everyday words", () => {
  for (const [text, budget] of [["double it", 2e6], ["half the budget", 5e5], ["add another 2 lakh", 12e5], ["bring it down to 7", 7e5], ["let's go with 8 lakh instead", 8e5]])
    assert.equal(say(text).brief.budget, budget, text);
});
test("creators can be named by their place in the plan", () => {
  assert.deepEqual(say("I don't like the second one").brief.without, ["0567"]);
  assert.deepEqual(say("I don't trust 0110").brief.without, ["0110"]);
  assert.deepEqual(say("why is the first one there?"), { ask: "why", id: "0110" });
});
test("questions never change the plan", () => {
  for (const text of ["why so many study creators?", "who gets the most money?", "how did you choose?", "is beauty growing?", "what do I get for 5 lakh more?", "which topics are music?"])
    assert.ok(!say(text).brief || say(text).ask, text);
});
