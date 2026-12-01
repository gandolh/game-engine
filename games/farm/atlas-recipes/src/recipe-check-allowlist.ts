export const RECIPE_CHECK_ALLOWLIST = [
  { frame: "structure/big-tree-bare", rule: "lone-pixel", reason: "snowflakes around the winter tree" },
  { frame: "structure/big-tree-autumn", rule: "lone-pixel", reason: "falling leaves under the autumn canopy" },

  { frame: "indicator/hpbar-bg", rule: "corners", reason: "the health bar's background fills its frame" },
  { frame: "structure/dock", rule: "corners", reason: "to review: a dock piece drawn edge to edge, like a tile" },
  { frame: "structure/cargo-ship", rule: "corners", reason: "to review: the ship fills its frame to the corners" },

  { frame: "structure/*", rule: "floor-row", reason: "a catalogue of different buildings and objects" },
  { frame: "structure/*", rule: "height", reason: "a catalogue of different buildings and objects" },
  { frame: "decoration/*", rule: "floor-row", reason: "a catalogue of different decorations" },
  { frame: "decoration/*", rule: "height", reason: "a catalogue of different decorations" },
  { frame: "indicator/*", rule: "floor-row", reason: "different icons and bars, each placed on its own" },
  { frame: "indicator/*", rule: "height", reason: "different icons and bars, each placed on its own" },
  { frame: "tool/*", rule: "floor-row", reason: "different tools, drawn as hotbar icons" },
  { frame: "tool/*", rule: "height", reason: "different tools, drawn as hotbar icons" },
  { frame: "fish/*", rule: "floor-row", reason: "different fish species" },
  { frame: "product/*", rule: "floor-row", reason: "different products" },
  { frame: "product/*", rule: "height", reason: "different products" },
  { frame: "fruit/*", rule: "floor-row", reason: "different fruits" },
  { frame: "fruit/*", rule: "height", reason: "different fruits" },
  {
    frame: "farmer/opportunist",
    rule: "height",
    reason: "the five farmers' base frames are different people; the opportunist's hat is taller",
  },

  ...["carrot", "corn", "grape", "pumpkin", "radish", "tomato", "wheat", "winter-squash"].flatMap((crop) => [
    { frame: `crop/${crop}/*`, rule: "floor-row", reason: "growth stages, from seed to ripe" } as const,
    { frame: `crop/${crop}/*`, rule: "height", reason: "growth stages, from seed to ripe" } as const,
  ]),
] as const;
