import { HOLLOW_PAL } from "../render/hollow-palette";
import { toFloatRgb } from "./materials";

const SICK_RGB = toFloatRgb(HOLLOW_PAL.greenDark);

export function sicklyTint(
  baseTint: readonly [number, number, number, number],
): readonly [number, number, number, number] {
  return [baseTint[0] * SICK_RGB[0], baseTint[1] * SICK_RGB[1], baseTint[2] * SICK_RGB[2], baseTint[3]];
}
