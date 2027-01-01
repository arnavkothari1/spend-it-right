import { test } from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../app/style.css", import.meta.url), "utf8");
const [light, dark] = [...css.matchAll(/:root\{([^}]*)\}/g)].map(m => Object.fromEntries([...m[1].matchAll(/--(\w+):(#[0-9a-f]+)/g)].map(x => [x[1], x[2]])));
const lum = hex => {
  const h = hex.length === 4 ? [...hex.slice(1)].map(c => c + c) : hex.slice(1).match(/../g);
  const [r, g, b] = h.map(c => parseInt(c, 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// Input borders, focus ring, range bar and its marks, and the outline of the budget segments (WCAG 1.4.11).
for (const [theme, t] of Object.entries({ light, dark })) {
  test(`${theme} theme: non-text colours reach 3:1`, () => {
    for (const name of ["edge", "ring", "s1", "s2", "ink"]) for (const back of ["sheet", "ground"]) {
      assert.ok(ratio(t[name], t[back]) >= 3, `--${name} on --${back}: ${ratio(t[name], t[back]).toFixed(2)}`);
    }
  });
}

// Labels on the budget segments (WCAG 1.4.3). The label colours are written out in style.css, not as variables.
for (const [theme, t, on12, on34] of [["light", light, "#fff", "#13242b"], ["dark", dark, "#0e181c", "#e6eef0"]]) {
  test(`${theme} theme: segment labels reach 4.5:1`, () => {
    for (const [text, names] of [[on12, ["s1", "s2"]], [on34, ["s3", "s4"]]]) for (const name of names) {
      assert.ok(ratio(text, t[name]) >= 4.5, `${text} on --${name}: ${ratio(text, t[name]).toFixed(2)}`);
    }
  });
}
