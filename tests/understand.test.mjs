import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { likeliest, meaning, pieces, wake } from "../app/understand.js";
import { readGoal, readReply } from "../app/reader.js";

const file = n => fs.readFileSync(new URL(`../app/model/${n}`, import.meta.url), "utf8");
const heads = JSON.parse(file("heads.json"));

test("text is cut the way the model was trained on", () => {
  const vocab = new Map(file("vocab.txt").split("\n").map((w, i) => [w.trimEnd(), i]));
  assert.deepEqual(pieces("Hello, world", vocab), [101, 7592, 1010, 2088, 102]);
  assert.ok(pieces("word ".repeat(200), vocab).length <= 64);
});

test("the likelier meaning comes first and shares add to one", () => {
  const r = likeliest({ names: ["a", "b"], w: [[1, 0], [0, 1]], b: [0, 0] }, [0, 2]);
  assert.equal(r[0].name, "b");
  assert.ok(Math.abs(r[0].p + r[1].p - 1) < 1e-9);
});

// Otherwise a suggested button would send the manager round in a circle.
test("the rules can read every reply the second reader suggests", () => {
  const brief = readGoal("sunscreen for college students 10 lakh");
  for (const [name, [, act]] of Object.entries(heads.replies.acts))
    if (!["other", "approve"].includes(name)) assert.ok(!readReply(act, brief, ["0110", "0567"]).unclear, `${name}: ${act}`);
});

test("a missing vocabulary file stops the model instead of guessing", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response('{"message":"not found"}', { status: 404 });
  try {
    await assert.rejects(wake(), /vocab\.txt/);
    assert.equal(await meaning("replies", "hello"), null);
  } finally { globalThis.fetch = real; }
});
