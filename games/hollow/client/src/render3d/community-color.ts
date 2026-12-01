import type { HOLLOW_PAL } from "../render/hollow-palette";

export const COMMUNITY_COLOR_ROLES: readonly (keyof typeof HOLLOW_PAL)[] = [
  "blue",
  "green",
  "gold",
  "crimson",
  "plum",
  "cyan",
  "orange",
  "mauve",
];

export function communityColorRole(communityId: number): keyof typeof HOLLOW_PAL {
  const n = COMMUNITY_COLOR_ROLES.length;
  const idx = ((Math.floor(Math.abs(communityId)) % n) + n) % n;
  return COMMUNITY_COLOR_ROLES[idx]!;
}
