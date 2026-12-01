import { CITADEL_PAL as EDG } from "../../citadel-palette";
import { rgbOf } from "@engine/core";
import type { MaterialKey } from "./types";

export type Rgba = readonly [number, number, number, number];

function rgba(hex: string): Rgba {
  const [r, g, b] = rgbOf(hex);
  return [r, g, b, 255];
}

export interface FaceTones {
  readonly top: Rgba;
  readonly left: Rgba;
  readonly right: Rgba;
  readonly outline: Rgba;
  readonly emissive?: true;
}

export const MATERIALS: Record<MaterialKey, FaceTones> = {
  plaster: { top: rgba(EDG.cream), left: rgba(EDG.skin), right: rgba(EDG.skinMid), outline: rgba(EDG.bark) },
  timber: { top: rgba(EDG.skin), left: rgba(EDG.wood), right: rgba(EDG.woodDark), outline: rgba(EDG.bark) },
  darkwood: { top: rgba(EDG.wood), left: rgba(EDG.woodDark), right: rgba(EDG.bark), outline: rgba(EDG.black) },
  tile: { top: rgba(EDG.orange), left: rgba(EDG.rust), right: rgba(EDG.red), outline: rgba(EDG.crimson) },
  stone: { top: rgba(EDG.silver), left: rgba(EDG.steel), right: rgba(EDG.slate), outline: rgba(EDG.navy) },
  oven: { top: rgba(EDG.gold), left: rgba(EDG.clay), right: rgba(EDG.woodDark), outline: rgba(EDG.bark) },
  greenroof: { top: rgba(EDG.green), left: rgba(EDG.greenMid), right: rgba(EDG.greenDark), outline: rgba(EDG.teal) },
  signal: { top: rgba(EDG.rust), left: rgba(EDG.red), right: rgba(EDG.crimson), outline: rgba(EDG.bark) },
  pit: { top: rgba(EDG.slate), left: rgba(EDG.navy), right: rgba(EDG.ink), outline: rgba(EDG.black) },
  window: { top: rgba(EDG.slate), left: rgba(EDG.navy), right: rgba(EDG.ink), outline: rgba(EDG.black) },
  lampGlow: {
    top: rgba(EDG.gold),
    left: rgba(EDG.gold),
    right: rgba(EDG.gold),
    outline: rgba(EDG.rust),
    emissive: true,
  },
  hotEmber: {
    top: rgba(EDG.yellow),
    left: rgba(EDG.yellow),
    right: rgba(EDG.yellow),
    outline: rgba(EDG.crimson),
    emissive: true,
  },
};
