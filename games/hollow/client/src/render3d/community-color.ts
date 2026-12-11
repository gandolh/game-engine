import type { HOLLOW_PAL } from "../render/hollow-palette";

type ColorRole = keyof typeof HOLLOW_PAL;

export const COMMUNITY_COLOR_ROLES: readonly [ColorRole, ...ColorRole[]] = [
  "blue",
  "green",
  "gold",
  "crimson",
  "plum",
  "cyan",
  "orange",
  "mauve",
];

export function communityColorRole(communityId: number): ColorRole {
  const n = COMMUNITY_COLOR_ROLES.length;
  const idx = ((Math.floor(Math.abs(communityId)) % n) + n) % n;
  return COMMUNITY_COLOR_ROLES[idx] ?? COMMUNITY_COLOR_ROLES[0];
}
