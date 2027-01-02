// preview.html is the app packed by pipeline/bundle.py. One bad rewrite there leaves a page that does nothing.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import test from "node:test";

test("the one-file copy's script parses", () => {
  const page = fs.readFileSync(new URL("../preview.html", import.meta.url), "utf8");
  const script = page.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
  const check = spawnSync(process.execPath, ["--check", "--input-type=module"], { input: script, encoding: "utf8" });
  assert.equal(check.status, 0, check.stderr);
});
