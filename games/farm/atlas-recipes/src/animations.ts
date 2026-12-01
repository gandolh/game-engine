export interface AnimationDecl {
  readonly name: string;
  readonly frames: readonly string[];
  readonly frameDurationMs: number | readonly number[];
  readonly mode: "loop" | "once";
}

export const FORGE_FIRE_ANIMATION = {
  name: "forge-fire",
  frames: ["structure/forge-fire-a", "structure/forge-fire-b", "structure/forge-fire-c"],
  frameDurationMs: 140,
  mode: "loop",
} as const satisfies AnimationDecl;

export const FOAM_ANIMATION = {
  name: "foam",
  frames: ["tile/foam-a", "tile/foam-b", "tile/foam-c"],
  frameDurationMs: 600,
  mode: "loop",
} as const satisfies AnimationDecl;

export const FORGE_SMOKE_ANIMATION = {
  name: "forge-smoke",
  frames: ["structure/forge-smoke-a", "structure/forge-smoke-b", "structure/forge-smoke-c"],
  frameDurationMs: 700 / 3,
  mode: "loop",
} as const satisfies AnimationDecl;

export const WATERFALL_FALL_ANIMATION = {
  name: "waterfall-fall",
  frames: ["tile/waterfall-fall-a", "tile/waterfall-fall-b", "tile/waterfall-fall-c"],
  frameDurationMs: 180,
  mode: "loop",
} as const satisfies AnimationDecl;

export const CAMPFIRE_ANIMATION = {
  name: "campfire",
  frames: ["structure/campfire-a", "structure/campfire-b", "structure/campfire-c"],
  frameDurationMs: 130,
  mode: "loop",
} as const satisfies AnimationDecl;

export const WEATHER_BEACON_ANIMATION = {
  name: "weather-beacon",
  frames: ["structure/weather-beacon-a", "structure/weather-beacon-b"],
  frameDurationMs: 500,
  mode: "loop",
} as const satisfies AnimationDecl;

export const FISHING_SPOT_ANIMATION = {
  name: "fishing-spot",
  frames: ["structure/fishing-spot", "structure/fishing-spot-b", "structure/fishing-spot-c"],
  frameDurationMs: 400,
  mode: "loop",
} as const satisfies AnimationDecl;

export const BIRD_FLAP_ANIMATION = {
  name: "bird-flap",
  frames: ["decoration/bird-a", "decoration/bird-b"],
  frameDurationMs: 200,
  mode: "loop",
} as const satisfies AnimationDecl;

export const FARM_ANIMATIONS: readonly AnimationDecl[] = [
  FOAM_ANIMATION,
  FORGE_FIRE_ANIMATION,
  FORGE_SMOKE_ANIMATION,
  WATERFALL_FALL_ANIMATION,
  CAMPFIRE_ANIMATION,
  WEATHER_BEACON_ANIMATION,
  FISHING_SPOT_ANIMATION,
  BIRD_FLAP_ANIMATION,
];
