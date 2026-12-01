import { CITADEL_PAL as EDG } from "../citadel-palette";
import { rgbOf } from "@engine/core";

function rgba(hex: string): readonly [number, number, number, number] {
  const [r, g, b] = rgbOf(hex);
  return [r, g, b, 255];
}

const NONE: readonly [number, number, number, number] = [0, 0, 0, 0];

export const SWATCH: Readonly<Record<string, readonly [number, number, number, number]>> = {
  ".": NONE,

  "#": rgba(EDG.black),
  "%": rgba(EDG.bark),
  i: rgba(EDG.ink),

  w: rgba(EDG.wood),
  W: rgba(EDG.woodDark),
  t: rgba(EDG.tan),
  c: rgba(EDG.cream),

  r: rgba(EDG.clay),
  R: rgba(EDG.rust),
  x: rgba(EDG.crimson),
  e: rgba(EDG.red),

  o: rgba(EDG.orange),
  O: rgba(EDG.gold),
  y: rgba(EDG.yellow),

  g: rgba(EDG.green),
  G: rgba(EDG.greenMid),
  d: rgba(EDG.greenDark),
  T: rgba(EDG.teal),

  s: rgba(EDG.steel),
  S: rgba(EDG.slate),
  n: rgba(EDG.navy),
  l: rgba(EDG.silver),
  v: rgba(EDG.white),

  b: rgba(EDG.blue),
  B: rgba(EDG.skyBlue),
  C: rgba(EDG.cyan),

  p: rgba(EDG.plum),
  m: rgba(EDG.mauve),
  P: rgba(EDG.salmon),

  k: rgba(EDG.skin),
  K: rgba(EDG.skinMid),
};

export function colorOf(ch: string): readonly [number, number, number, number] {
  const c = SWATCH[ch];
  if (c === undefined) throw new Error(`citadel sprite palette: unknown swatch char "${ch}"`);
  return c;
}
