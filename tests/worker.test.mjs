import assert from "node:assert/strict";
import test from "node:test";
import worker from "../server/worker.js";

const post = () => new Request("https://worker.test/", { method: "POST", body: JSON.stringify({ kind: "goal", text: "a lamp" }),
  headers: { Origin: "http://localhost:8000", "CF-Connecting-IP": "203.0.113.7" } });
const AI = { run: async () => ({ response: '{"product":"lamp"}' }) };

test("one address over its limit is turned away before the model is used", async () => {
  const keys = [], LIMIT = { limit: async ({ key }) => (keys.push(key), { success: false }) };
  const r = await worker.fetch(post(), { LIMIT, AI: { run: () => assert.fail("the model ran") } });
  assert.deepEqual([r.status, r.ok, r.headers.get("Access-Control-Allow-Origin"), keys], [429, false, "http://localhost:8000", ["203.0.113.7"]]);
});
test("within the limit, without the binding, or if it fails, the message is answered", async () => {
  for (const LIMIT of [{ limit: async () => ({ success: true }) }, undefined, { limit: async () => { throw new Error("down"); } }])
    assert.equal((await worker.fetch(post(), { AI, LIMIT })).status, 200);
});
