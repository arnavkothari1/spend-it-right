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

// Text (WCAG 1.4.3) on the page and on the grey fill, and white on the blue buttons. Borders and focus ring reach 3:1 (1.4.11).
for (const [theme, t] of Object.entries({ light, dark: { ...light, ...dark } })) {
  test(`${theme} theme: colours keep their contrast`, () => {
    const pairs = [...["ink", "soft", "link", "bad"].flatMap(f => [[t[f], t.bg, 4.5, f], [t[f], t.fill, 4.5, f]]),
      ["#ffffff", t.blue, 4.5, "button"], [t.edge, t.bg, 3, "edge"], [t.edge, t.fill, 3, "edge"]];
    for (const [fore, back, least, name] of pairs) assert.ok(ratio(fore, back) >= least, `--${name} on ${back}: ${ratio(fore, back).toFixed(2)}`);
  });
}
