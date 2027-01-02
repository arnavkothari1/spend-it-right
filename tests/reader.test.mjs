import assert from "node:assert/strict";
import test from "node:test";
import { answer, money, question, readGoal, readReply } from "../app/reader.js";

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
test("other ways to forbid, or to say who goes and who stays", () => {
  assert.deepEqual(say("under no circumstances remove 0567").brief.without, []);
  const r = say("0110 should stay but 0567 must go");
  assert.deepEqual([r.brief.must, r.brief.without], [["0110"], ["0567"]]);
  assert.equal(say("nobody below 50k followers").brief.minFollowers, 50000);
  assert.equal(say("don't bother with a smaller round").ask, "declined");
  assert.ok(!say("can we avoid dropping 0110 if we cut to 7 lakh").brief);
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

test("a question never changes the plan by itself", () => {
  for (const t of ["should we cut to 6 lakh", "can we drop 0567", "Should the posts be educational or fun?", "Is 9.9 lakh the total?"])
    assert.equal(say(t).ask, "whatif", t);
  assert.deepEqual(say("can you drop 0567").brief.without, ["0567"]);
});

test("common questions reach the right answer", () => {
  for (const [t, ask] of [["How many views do you expect?", "total"], ["What's the budget split?", "split"], ["What is their engagement rate?", "engagement"],
    ["How do we track the results?", "track"], ["Can we pay them by results?", "deal"], ["Are the creators Indian?", "indian"],
    ["Are these creators popular among college students?", "audience"], ["Is skincare popular?", "trend"], ["What's the expected return on investment?", "sales"],
    ["Why are these specific creators chosen?", "how"], ["Is the budget spread evenly?", "equal"], ["Why is money left over?", "unspent"]])
    assert.equal(say(t).ask, ask, t);
});

test("a figure the manager rejects is never used as the budget", () => {
  assert.equal(say("Cut the budget, we can't afford 9.9 lakh.").ask, "howmuch");
  assert.equal(say("Why 9.9 lakh? It's too high.").ask, "expensive");
  assert.equal(say("Pay 9.9 lakh for 10 creators? That's way too much.").ask, "expensive");
  assert.equal(say("Raise payment to Rs 12,00,000 for more impact").brief.budget, 12e5);
  assert.equal(say("Cut it from 10 lakh to 8 lakh").brief.budget, 8e5);
});

test("a drastic budget change is confirmed first", () => {
  const r = say("Use 99,000 total, not 9.9 lakh");
  assert.deepEqual([r.ask, r.brief.budget], ["whatif", 99000]);
});

test("creator counts, popularity and examples are not misread", () => {
  assert.equal(say("Why not 15 creators?").brief.maxCreators, 15);
  assert.equal(say("Increase budget to 12 creators").brief.maxCreators, 12);
  assert.equal(say("Use more popular creators").brief.minFollowers, 1e6);
  assert.ok(say("Can you provide examples of past successful campaigns?").unclear);
  assert.equal(say("Creator 0234's post should include college events").ask, "content");
});

test("prices, views and languages for part of the plan are not taken as the whole budget", () => {
  assert.equal(say("Raise payment to Rs 12,00,000 for better results.").brief.budget, 12e5);
  assert.deepEqual(say("Remove Creator 0110, they're too expensive.").brief.without, ["0110"]);
  assert.equal(say("Raise payment to Rs 10,000 each for better reach.").ask, "prices");
  assert.equal(say("Increase views for all creators by 20%.").lift, 1.2);
  assert.equal(say("Ask for a breakdown of view counts per creator.").ask, "viewsplit");
  assert.equal(say("Ask for more details on Creator 0567's audience.").ask, "audience");
  assert.equal(say("Include regional languages like Tamil and Telugu.").ask, "languages");
  assert.deepEqual(say("only Tamil creators").brief.languages, ["tamil"]);
});

test("reserves, rates and other platforms are understood", () => {
  assert.equal(say("Add a 10% contingency fund.").brief.budget, 9e5);
  assert.equal(say("Increase the expected views by 30%.").lift, 1.3);
  assert.equal(say("Change payment structure to per view.").ask, "deal");
  assert.equal(say("Switch to Instagram for better reach.").ask, "platform");
  assert.equal(say("Check the total payment, Rs 9,90,000 seems low for 10 creators.").ask, "whatif");
  assert.equal(question(readGoal("a campaign for our app, 2.5 lakh"))?.need, "goal");
});

test("changing the number of creators or swapping one is understood", () => {
  assert.equal(say("Cut costs by using 8 creators instead of 10.").brief.maxCreators, 8);
  assert.equal(say("Reduce the number of creators to focus on quality.").brief.maxCreators, 5);
  assert.deepEqual(say("Change Creator 0567 to a skincare influencer.").brief.without, ["0567"]);
  assert.equal(say("Use different platforms for wider distribution.").ask, "platform");
  assert.equal(say("Adjust the payment to match the expected views.").ask, "prices");
  assert.equal(readGoal("our AI-powered personal finance app, 5 lakh").topics.money > 0, true);
});

test("several requests in one message are all carried out", () => {
  const r = say("Cut the budget to 6 lakh, drop 0110, and why is 0567 so costly?");
  assert.equal(r.brief.budget, 6e5); assert.deepEqual(r.brief.without, ["0110"]);
  assert.deepEqual(r.asks, [{ ask: "why", id: "0567", cost: true }]);
  const s = say("Swap 0110 for 0567");
  assert.deepEqual([s.brief.without, s.brief.must], [["0110"], ["0567"]]);
  assert.equal(say("What if we cut to 6 lakh and drop 0110?").ask, "whatif");
  assert.deepEqual(say("Looks good but drop 0110").asks, [{ ask: "approvelater" }]);
});

test("what was not acted on is admitted", () => {
  assert.deepEqual(say("Cut the budget to 8 lakh and make the posts rhyme").missed, ["make the posts rhyme"]);
});

test("Hinglish reads like the English it means", () => {
  for (const [hi, en] of [["0110 hata do", "drop 0110"], ["budget 6 lakh kar do", "make the budget 6 lakh"], ["comedy mat rakho", "no comedy"], ["sirf hindi creators chahiye", "only hindi"],
    ["kitne views aayenge", "how many views in total"], ["kya ye creators asli hain", "are they fake"], ["0110 ki jagah 0567 lo", "replace 0110 with 0567"]])
    assert.deepEqual(say(hi), say(en), hi);
  assert.equal(readGoal("ladkiyon ke liye kapde, 5 lakh").topics.fashion, 1);
});

test("a price per creator is a ceiling, not a new budget", () => {
  const r = say("Shift to 15 creators at Rs 66,000 each");
  assert.deepEqual([r.brief.budget, r.brief.maxPay, r.brief.maxCreators], [1e6, 66000, 15]);
  assert.equal(say("The payment per creator is Rs 99,000, does that cover their time?").brief, undefined);
  assert.equal(say("Reduce the number of creators to 8").brief.maxCreators, 8);
});

test("an instruction about a creator's posts is not a question about the creator", () => {
  assert.equal(say("Make Creator 0567 focus on sun protection myths").ask, "content");
  assert.equal(say("Increase views for Creator 0110 to 5 lakh").ask, "fixedviews");
});

test("asking for a check never changes the plan", () => {
  for (const t of ["Check if creators can film on campus.", "Specify the type of content: educational, reviews, or testimonials.", "Check if the total cost of Rs 9,90,000 is within budget."])
    assert.ok(!say(t).brief || say(t).ask, t);
  assert.deepEqual(say("make sure creator 0567 is in").brief.must, ["0567"]);
});

test("a negated creator request is never carried out", () => {
  for (const t of ["never drop creator 0110", "no dropping 0110", "stop dropping 0110", "neither drop 0110 nor 0567", "do not, under any circumstances, drop 0110", "never, ever drop 0110", "don't drop creator 0110", "please do not remove 0110", "0110 ko mat hatao"]) {
    const b = say(t).brief;
    assert.deepEqual([b.must[0], b.without], ["0110", []], t);
  }
  for (const t of ["don't add creator 0001", "never include 0001"]) {
    const b = say(t).brief;
    assert.deepEqual([b.must, b.without], [[], ["0001"]], t);
  }
  for (const t of ["drop everyone except creator 0110", "drop everyone but creator 0110", "don't add creator 0001 or drop creator 0110", "don't give creator 0110 more money"])
    assert.ok(say(t).asks?.every(a => a.ask === "declined") || say(t).ask === "declined", t);
});

test("a negated ceiling limits the budget and never raises it", () => {
  for (const [t, budget] of [["no more than 8 lakh", 8e5], ["never spend more than 5 lakh", 5e5], ["we can't spend more than 5 lakh", 5e5],
    ["don't go over 8 lakh", 8e5], ["10 lakh se zyada mat kharch karo", 1e6], ["no more than 20 lakh", 1e6]])
    assert.equal(say(t).brief.budget, budget, t);
  assert.equal(say("don't use more than 5 creators").brief.maxCreators, 5);
  assert.equal(say("no more than 5 creators").brief.maxCreators, 5);
});

test("what is refused or unclear changes nothing and says so", () => {
  for (const t of ["don't cut the budget to 5 lakh", "we can't spend 20 lakh", "don't play it safer", "don't avoid comedy", "I don't mind comedy",
    "don't remove Tamil creators", "don't limit it to 5 creators", "don't use big creators", "don't take more risk", "budget 5 lakh mat karo",
    "Tamil creators ko mat hatao", "safe mat khelo", "what if we don't play it safer"]) {
    const r = say(t);
    assert.equal(r.brief, undefined, t);
    assert.ok([r, ...(r.asks || [])].some(a => a.ask === "declined"), t);
  }
});

test("words that mean leaving something out still work", () => {
  for (const t of ["no comedy", "don't use comedy", "never include comedy", "I don't want comedy"])
    assert.ok(say(t).brief.avoid.includes("comedy"), t);
  assert.ok(!say("don't include Tamil creators").brief.languages.includes("tamil"));
  assert.ok(say("I don't mind comedy").asks === undefined);
  const again = readReply("I don't mind comedy", say("no comedy").brief, order).brief;
  assert.ok(!again.avoid.includes("comedy"));
});

test("one refusal does not lose the rest of the message", () => {
  for (const t of ["cut the budget to 8 lakh without dropping 0110", "Cut the budget to 8 lakh, never drop 0110"]) {
    const b = say(t).brief;
    assert.deepEqual([b.budget, b.must, b.without], [8e5, ["0110"], []], t);
  }
  const r = say("drop 0567 and don't play it safer");
  assert.deepEqual([r.brief.without, r.brief.care, r.asks[0].ask, r.missed], [["0567"], "balanced", "declined", undefined]);
});

test("a question with or without a negative is only answered", () => {
  for (const t of ["Have you considered dropping creator 0110?", "Drop creator 0110?", "can't we cut to 8 lakh?", "0110 ko hata sakte hain?"])
    assert.equal(say(t).ask, "whatif", t);
});

test("a goal that says what the product is not leaves that out", () => {
  for (const t of ["We are not a beauty brand, we sell protein, 10 lakh", "We don't sell skincare, we sell protein, 10 lakh"]) {
    const b = readGoal(t);
    assert.ok(b.topics.fitness === 1 && !b.topics.beauty, t);
  }
  assert.equal(readGoal("a face wash that is not sticky, 5 lakh").topics.beauty, 1);
});

test("dollar budgets are refused plainly and never converted", () => {
  for (const t of ["sunscreen $5000", "sunscreen, 5000 dollars", "sunscreen, USD 50k"]) {
    const b = readGoal(t);
    assert.equal(b.budget, null, t); assert.match(question(b).text, /rupees/, t);
  }
  const again = answer({ need: "budget", goal: "sunscreen" }, "$5000");
  assert.equal(again.budget, null); assert.match(question(again).text, /rupees/);
  for (const t of ["make it $5000", "cut the budget to 5000 dollars", "$5000 kar do"]) assert.deepEqual(say(t), { ask: "dollars" }, t);
  assert.equal(money("5 lakh, about $6000"), 5e5);
});

test("a bare budget figure is rupees, a count is not", () => {
  assert.equal(say("make it 500000").brief.budget, 5e5);
  assert.equal(say("make it 5,00,000").brief.budget, 5e5);
  assert.deepEqual([say("make it 8000").ask, say("make it 8000").brief.budget], ["toosmall", 8000]);
  for (const t of ["make it 5 creators", "make it 5"]) assert.deepEqual([say(t).brief.budget, say(t).brief.maxCreators], [1e6, 5], t);
  assert.equal(money("1915"), null);
});

test("a budget that is too small says so", () => {
  for (const t of ["Cut the budget to ₹500", "make it ₹500"]) assert.deepEqual([say(t).ask, say(t).brief.budget], ["toosmall", 500], t);
  assert.match(question(answer({ need: "budget", goal: "sunscreen" }, "500"), 20000).text, /₹500 is too small.*₹20,000/);
});

test("a new product given with the budget replaces the old one", () => {
  const pending = { need: "budget", goal: "a face wash for students" };
  const b = answer(pending, "actually we sell protein powder, 5 lakh");
  assert.deepEqual([b.topics.fitness, b.topics.beauty, b.budget], [1, undefined, 5e5]);
  for (const t of ["5 lakh", "500000", "5 lakh for students", "5 lakh, it is a gentle face wash"]) {
    const kept = answer(pending, t);
    assert.deepEqual([kept.topics.beauty, kept.budget], [1, 5e5], t);
  }
});

test("a creator topic given with the budget keeps the goal", () => {
  for (const [t, topic] of [["5 lakh, comedy creators please", "comedy"], ["5 lakh, and focus on food creators", "food"]]) {
    const b = answer({ need: "budget", goal: "sunscreen" }, t);
    assert.deepEqual([b.topics.beauty, b.topics[topic], b.budget], [1, 1, 5e5], t);
  }
  assert.ok(answer({ need: "budget", goal: "sunscreen" }, "5 lakh, no comedy creators").avoid.includes("comedy"));
});

test("not minding a removal is consent", () => {
  for (const t of ["I don't mind if you drop 0110", "I don't mind if you remove 0110", "I don't mind if you drop/remove 0110", "I wouldn't mind dropping 0110", "I wouldn't mind removing 0110"]) {
    const b = say(t).brief;
    assert.deepEqual([b.without, b.must], [["0110"], []], t);
  }
});

test("a negated 'more than' is a ceiling, never an addition", () => {
  for (const t of ["We don't have more than 5 lakh", "We can't do more than 5 lakh"]) assert.equal(say(t).brief.budget, 5e5, t);
  for (const t of ["Nobody should get more than 1 lakh", "No single creator should get more than 1 lakh", "Don't pay any creator more than 1 lakh"]) {
    const b = say(t).brief;
    assert.deepEqual([b.budget, b.maxPay], [1e6, 1e5], t);
  }
});

test("refusing big creators does not keep only them", () => {
  for (const t of ["We don't want big creators", "no big names", "no famous creators"]) {
    const b = say(t).brief;
    assert.deepEqual([b.minFollowers, b.maxFollowers], [null, 1e6], t);
  }
});

test("the figure we do not have is not the budget, and no change is claimed without one", () => {
  const r = say("We don't have 10 lakh, we have 5 lakh");
  assert.deepEqual([r.brief.budget, r.note], [5e5, ["changed the budget"]]);
  assert.deepEqual(say("we have 10 lakh").note, ["kept the budget as it is"]);
});

test("wondering aloud changes nothing by itself", () => {
  for (const t of ["Tell me if 5 lakh would work", "I wonder whether we should drop 0110", "Tell me if we can drop 0110 and cut to 5 lakh"])
    assert.equal(say(t).ask, "whatif", t);
});

test("refusing one size does not refuse the size asked for after the comma", () => {
  for (const [t, min, max] of [["I don't want unknown creators, I want famous creators", 1e6, null], ["I don't want famous creators, I want unknown creators", null, 2e5]]) {
    const b = say(t).brief;
    assert.deepEqual([b.minFollowers, b.maxFollowers], [min, max], t);
  }
});

test("creator words answer the product question", () => {
  for (const t of ["food creators", "food and comedy creators", "they focus on food"]) {
    const b = answer({ need: "goal", goal: "zorbs, 5 lakh" }, t);
    assert.deepEqual([b.topics.food, question(b)], [1, null], t);
  }
});

test("the quoted goal keeps the words as typed", () => {
  const t = "5 lakh, and focus on food creators";
  assert.equal(answer({ need: "budget", goal: "We are launching a sunscreen" }, t).goal, `We are launching a sunscreen. ${t}`);
});

test("'not more' sets the budget and adds nothing", () => {
  for (const t of ["We have 5 lakh, not more", "We have 5 lakh, no more"]) assert.equal(say(t).brief.budget, 5e5, t);
});

test("a count of fans, likes or followers is never the budget or a head count", () => {
  for (const t of ["at most 500000 fans", "at most 600000 likes", "at most 500000 follower"]) {
    const b = say(t).brief;
    assert.deepEqual([b?.budget ?? 1e6, b?.maxPay ?? null, b?.maxCreators ?? 10], [1e6, null, 10], t);
  }
});

test("what we can pay is the whole budget, not a cap on one creator", () => {
  const b = say("we can pay at most 500000").brief;
  assert.deepEqual([b.budget, b.maxPay], [5e5, null]);
  assert.equal(say("pay nobody more than 50000").brief.maxPay, 5e4);
});

test("spending less without a creator is not about that creator's pay", () => {
  const b = say("spend at most 5 lakh without creator 0012").brief;
  assert.deepEqual([b.budget, b.without], [5e5, ["0012"]]);
  assert.deepEqual(say("spend less without creator 0012").brief.without, ["0012"]);
  assert.equal(say("pay creator 0110 less").ask, "pay");
});
