import { ParticleSystem, createRng } from "@engine/core";
import { scaleTicks, RAIDER_MOVE_INTERVAL_TICKS } from "@citadel/sim-core";
import type { VillagerSnapshot } from "@citadel/sim-core";
import { CitadelSmoke, CitadelFire } from "../render/citadel-fx";
import { CitadelWeather } from "../render/weather";
import { CitadelAmbientCrowd } from "../render/ambient-crowd";
import { EntityInterpolator } from "../render/entity-interp";
import { TICKS_PER_DAY } from "./constants";

export const renderToggles = {
  wash: true,
  clouds: true,
  lightPool: true,
  weather: true,
  ambientCrowd: true,
  smoke: true,
};

export const weather = new CitadelWeather();
export const ambientCrowd = new CitadelAmbientCrowd();

export const villagerInterp = new EntityInterpolator();
export const raiderInterp = new EntityInterpolator(scaleTicks(RAIDER_MOVE_INTERVAL_TICKS, TICKS_PER_DAY));

export const villagerDrawContext: {
  nowMs: number;
  fx: {
    villagerYOffset?: (v: VillagerSnapshot) => number;
    villagerPos?: (v: VillagerSnapshot) => { x: number; y: number };
  };
} = { nowMs: 0, fx: {} };

export const particles = new ParticleSystem();
const fxRng = createRng(0x5117_c0de);
export const smoke = new CitadelSmoke(particles, fxRng);
export const fire = new CitadelFire(particles, createRng(0xf1_2e_00d5));
export const appearAt = new Map<number, number>();
export const burningSince = new Map<number, number>();
