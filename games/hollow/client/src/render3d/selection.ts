import { HOLLOW_PAL } from "../render/hollow-palette";
import { toFloatRgb } from "./materials";

const GOLD_RGB = toFloatRgb(HOLLOW_PAL.gold);

const HIGHLIGHT_BOOST = 1.8;

export function selectedTint(
  baseTint: readonly [number, number, number, number],
): readonly [number, number, number, number] {
  return [
    baseTint[0] * GOLD_RGB[0] * HIGHLIGHT_BOOST,
    baseTint[1] * GOLD_RGB[1] * HIGHLIGHT_BOOST,
    baseTint[2] * GOLD_RGB[2] * HIGHLIGHT_BOOST,
    baseTint[3],
  ];
}
