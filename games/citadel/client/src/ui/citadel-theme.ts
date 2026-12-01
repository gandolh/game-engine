import type { IconRamp, Theme } from "@engine/ui";
import type { GoodType } from "@citadel/sim-core";
import { CITADEL_PAL } from "../render/citadel-palette";

export const CITADEL_THEME: Theme = {
  panelBg: CITADEL_PAL.ink,
  panelBorder: CITADEL_PAL.slate,
  borderWidth: 1,

  buttonBg: {
    normal: CITADEL_PAL.blue,
    hover: CITADEL_PAL.skyBlue,
    active: CITADEL_PAL.navy,
    disabled: CITADEL_PAL.slate,
  },
  buttonText: {
    normal: CITADEL_PAL.white,
    hover: CITADEL_PAL.white,
    active: CITADEL_PAL.silver,
    disabled: CITADEL_PAL.steel,
  },

  sliderTrack: CITADEL_PAL.navy,
  sliderFill: CITADEL_PAL.skyBlue,
  sliderThumb: {
    normal: CITADEL_PAL.silver,
    hover: CITADEL_PAL.white,
    active: CITADEL_PAL.cyan,
    disabled: CITADEL_PAL.slate,
  },

  checkboxBox: {
    normal: CITADEL_PAL.ink,
    hover: CITADEL_PAL.navy,
    active: CITADEL_PAL.blue,
    disabled: CITADEL_PAL.slate,
  },
  checkboxBorder: CITADEL_PAL.steel,
  checkboxCheck: CITADEL_PAL.green,

  textColor: CITADEL_PAL.cream,
  textMuted: CITADEL_PAL.steel,

  padding: 6,
  gap: 4,
  textScale: 1,
};

export const BUILD_ICON_RAMP: IconRamp = [CITADEL_PAL.ink, CITADEL_PAL.cream, CITADEL_PAL.white];

export const GOOD_ICON_RAMPS: Readonly<Record<GoodType, IconRamp>> = {
  grain: [CITADEL_PAL.clay, CITADEL_PAL.gold, CITADEL_PAL.yellow],
  flour: [CITADEL_PAL.bark, CITADEL_PAL.wood, CITADEL_PAL.cream],
  bread: [CITADEL_PAL.wood, CITADEL_PAL.tan, CITADEL_PAL.cream],
  wood: [CITADEL_PAL.bark, CITADEL_PAL.woodDark, CITADEL_PAL.wood],
  planks: [CITADEL_PAL.woodDark, CITADEL_PAL.clay, CITADEL_PAL.tan],
  stone: [CITADEL_PAL.ink, CITADEL_PAL.slate, CITADEL_PAL.silver],
  tools: [CITADEL_PAL.navy, CITADEL_PAL.steel, CITADEL_PAL.white],
};
