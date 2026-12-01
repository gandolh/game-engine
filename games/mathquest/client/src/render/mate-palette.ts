import { RESURRECT64, RESURRECT64_SET, nearestSwatch, type Resurrect64Color } from "@engine/core/render";

export { RESURRECT64, RESURRECT64_SET };
export type { Resurrect64Color };

export function nearestResurrect64(hex: string): Resurrect64Color {
  return nearestSwatch(hex, RESURRECT64);
}

export const MATE_PAL = {
  rust: "#b33831",
  clay: "#cd683d",
  cream: "#fdcbb0",
  tan: "#e6904e",
  wood: "#9e4539",
  woodDark: "#6e2727",
  bark: "#45293f",
  crimson: "#ae2334",
  red: "#e83b3b",
  orange: "#fb6b1d",
  gold: "#f9c22b",
  yellow: "#fbff86",
  green: "#91db69",
  greenMid: "#239063",
  greenDark: "#165a4c",
  teal: "#0b5e65",
  blue: "#4d65b4",
  skyBlue: "#4d9be6",
  cyan: "#30e1b9",
  white: "#ffffff",
  silver: "#c7dcd0",
  steel: "#9babb2",
  slate: "#7f708a",
  navy: "#323353",
  ink: "#3e3546",
  black: "#2e222f",
  hotPink: "#f04f78",
  plum: "#6b3e75",
  mauve: "#a24b6f",
  salmon: "#f68181",
  skin: "#fca790",
  skinMid: "#ab947a",
} satisfies Record<string, Resurrect64Color>;
