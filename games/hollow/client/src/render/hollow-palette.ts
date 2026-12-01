import { APOLLO, APOLLO_SET, nearestSwatch, type ApolloColor } from "@engine/core/render";

export { APOLLO, APOLLO_SET };
export type { ApolloColor };

export function nearestApollo(hex: string): ApolloColor {
  return nearestSwatch(hex, APOLLO);
}

export const HOLLOW_PAL = {
  rust: "#cf573c",
  clay: "#be772b",
  cream: "#e7d5b3",
  tan: "#e8c170",
  wood: "#ad7757",
  woodDark: "#7a4841",
  bark: "#4d2b32",
  crimson: "#752438",
  red: "#a53030",
  orange: "#da863e",
  gold: "#de9e41",
  yellow: "#e8c170",
  green: "#75a743",
  greenMid: "#468232",
  greenDark: "#25562e",
  teal: "#19332d",
  blue: "#3c5e8b",
  skyBlue: "#4f8fba",
  cyan: "#73bed3",
  white: "#ebede9",
  silver: "#c7cfcc",
  steel: "#819796",
  slate: "#577277",
  navy: "#202e37",
  ink: "#151d28",
  black: "#090a14",
  hotPink: "#c65197",
  plum: "#7a367b",
  mauve: "#a23e8c",
  salmon: "#df84a5",
  skin: "#d7b594",
  skinMid: "#c09473",

  skinLight: "#e7d5b3",
  skinDark: "#ad7757",
  skinDeep: "#7a4841",
  hairBlack: "#090a14",
  hairBrown: "#4d2b32",
  hairBlonde: "#e8c170",
  hairRed: "#da863e",
  hairGrey: "#577277",
} satisfies Record<string, ApolloColor>;
