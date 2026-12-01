import assert from "node:assert/strict";
import { panel, label, button } from "@engine/ui/widget";
import { computeLayout } from "@engine/ui/layout";
import { DEFAULT_THEME } from "@engine/ui/theme";

let clicked = false;
const btn = button("Click me", { onActivate: () => (clicked = true) });
const lbl = label("Hello from the tarball");
const root = panel({}, [lbl, btn]);

computeLayout(root, 0, 0, DEFAULT_THEME);

assert.ok(root.rect.width > 0 && root.rect.height > 0, "panel rect should be sized by layout");
assert.ok(lbl.rect.width > 0 && lbl.rect.height > 0, "label rect should be sized by layout");
assert.ok(btn.rect.width > 0 && btn.rect.height > 0, "button rect should be sized by layout");

btn.onActivate();
assert.equal(clicked, true, "onActivate handle should be callable");

console.log(
  "[ui] OK — panel/label/button + computeLayout wrote rects:",
  JSON.stringify({ panel: root.rect, label: lbl.rect, button: btn.rect }),
);
