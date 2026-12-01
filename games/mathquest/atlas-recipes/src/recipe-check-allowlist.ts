export const RECIPE_CHECK_ALLOWLIST: readonly {
  frame: string;
  rule: "lone-pixel" | "corners" | "floor-row" | "height";
  reason: string;
}[] = [];
