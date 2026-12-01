import type { AtlasRecipe, RecipeAllowance, RecipeRule, Rgba } from "./config";

export interface RecipeFinding {
  rule: RecipeRule;
  frame: string;
  x: number;
  y: number;
  detail: string;
}

const isTile = (name: string): boolean => name.startsWith("tile/");

function setOf(name: string): string {
  const cut = name.lastIndexOf("/");
  return cut < 0 ? name : name.slice(0, cut);
}

type Opaque = (ch: string) => boolean;

function opaqueAt(r: AtlasRecipe, opaque: Opaque, x: number, y: number): boolean {
  const row = r.pixels[y];
  return row !== undefined && x >= 0 && x < row.length && opaque(row.charAt(x));
}

export function checkFrame(r: AtlasRecipe, opaque: Opaque): RecipeFinding[] {
  if (isTile(r.name)) return [];
  const findings: RecipeFinding[] = [];
  const h = r.pixels.length;
  const w = r.pixels[0]?.length ?? 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!opaqueAt(r, opaque, x, y)) continue;
      let neighbours = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if ((dx !== 0 || dy !== 0) && opaqueAt(r, opaque, x + dx, y + dy)) neighbours += 1;
        }
      }
      if (neighbours === 0) findings.push({ rule: "lone-pixel", frame: r.name, x, y, detail: "no opaque neighbour" });
    }
  }
  const corners: [number, number][] = [
    [0, 0],
    [w - 1, 0],
    [0, h - 1],
    [w - 1, h - 1],
  ];
  for (const [x, y] of corners) {
    if (opaqueAt(r, opaque, x, y)) findings.push({ rule: "corners", frame: r.name, x, y, detail: "opaque corner" });
  }
  return findings;
}

function opaqueRows(r: AtlasRecipe, opaque: Opaque): { top: number; bottom: number } | null {
  let top = -1;
  let bottom = -1;
  r.pixels.forEach((row, y) => {
    for (const ch of row) {
      if (opaque(ch)) {
        if (top < 0) top = y;
        bottom = y;
        return;
      }
    }
  });
  return top < 0 ? null : { top, bottom };
}

function mode(values: readonly number[]): number {
  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best = values[0] ?? 0;
  for (const v of values) if ((counts.get(v) ?? 0) > (counts.get(best) ?? 0)) best = v;
  return best;
}

export function checkSets(recipes: readonly AtlasRecipe[], opaque: Opaque): RecipeFinding[] {
  const sets = new Map<string, AtlasRecipe[]>();
  for (const r of recipes) {
    if (isTile(r.name)) continue;
    const key = `${setOf(r.name)} ${r.pixels[0]?.length ?? 0}x${r.pixels.length}`;
    const set = sets.get(key);
    if (set === undefined) sets.set(key, [r]);
    else set.push(r);
  }
  const findings: RecipeFinding[] = [];
  for (const frames of sets.values()) {
    const measured = frames.flatMap((r) => {
      const rows = opaqueRows(r, opaque);
      return rows === null
        ? []
        : [{ r, floor: r.pixels.length - 1 - rows.bottom, bottom: rows.bottom, height: rows.bottom - rows.top + 1 }];
    });
    if (measured.length < 2) continue;
    const floor = mode(measured.map((m) => m.floor));
    const height = mode(measured.map((m) => m.height));
    for (const m of measured) {
      if (m.floor !== floor) {
        findings.push({
          rule: "floor-row",
          frame: m.r.name,
          x: 0,
          y: m.bottom,
          detail: `stands ${m.floor} px above its frame's bottom; its set stands ${floor} px above`,
        });
      }
      if (Math.abs(m.height - height) > 1) {
        findings.push({
          rule: "height",
          frame: m.r.name,
          x: 0,
          y: m.bottom - m.height + 1,
          detail: `is ${m.height} px tall; its set is ${height} px`,
        });
      }
    }
  }
  return findings;
}

export function checkRecipes(
  recipes: readonly AtlasRecipe[],
  swatches: Readonly<Record<string, Rgba>>,
): RecipeFinding[] {
  const opaque: Opaque = (ch) => (swatches[ch]?.[3] ?? 0) > 0;
  return [...recipes.flatMap((r) => checkFrame(r, opaque)), ...checkSets(recipes, opaque)];
}

export function isAllowed(finding: RecipeFinding, allow: readonly RecipeAllowance[]): boolean {
  return allow.some(
    (a) => a.rule === finding.rule && (a.frame === finding.frame || a.frame === `${setOf(finding.frame)}/*`),
  );
}

export function formatFinding(f: RecipeFinding): string {
  return `${f.frame}: ${f.rule} at (${f.x}, ${f.y}): ${f.detail}`;
}
