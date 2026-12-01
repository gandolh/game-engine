import type { System, SimContext, Rng } from "@engine/core";
import type { SimState, RaiderState, PlayerState } from "../sim-state";
import { pushEvent, removeOneVillager, releaseWorkersAt } from "../sim-state";
import type { GoodType } from "../entities/building";
import { getProductionDef, effectiveDefenseStrength } from "../entities/building";
import { igniteBuildingById, FIRE_WOODEN_TYPES } from "./fire-system";

const COZY_PILFER_GOODS: readonly GoodType[] = ["bread", "grain", "tools", "planks", "wood", "stone", "flour"];

const COZY_RAID_HAPPINESS_DIP = 8;

const RAID_IGNITE_CHANCE = 0.4;

type SiegeResult = "repelled" | "damage" | "sacked";

const CONSCRIPTION_DEFENSE_FACTOR = 0.5;

export function computeDefensiveStrength(state: SimState, p: PlayerState, cozy = true): number {
  let total = 0;
  const defendedTiles = new Set<number>();

  for (const entity of state.buildingWorld.query("building")) {
    if (entity.building.ownerId !== p.id) continue;
    const b = entity.building;
    const def = getProductionDef(b.type);
    if (def === undefined || def.defenseStrength === undefined) continue;
    const rs = entity.id !== undefined ? state.buildingState.get(entity.id) : undefined;
    total += effectiveDefenseStrength(def, rs?.level ?? 1);
    for (let dy = 0; dy < b.h; dy++) {
      for (let dx = 0; dx < b.w; dx++) {
        const tx = b.x + dx;
        const ty = b.y + dy;
        if (tx >= 0 && ty >= 0 && tx < state.width && ty < state.height) {
          defendedTiles.add(ty * state.width + tx);
        }
      }
    }
  }

  for (const wallIdx of p.wallTiles) {
    const wx = wallIdx % state.width;
    const wy = (wallIdx - wx) / state.width;
    const neighbors: Array<[number, number]> = [
      [wx, wy - 1],
      [wx + 1, wy],
      [wx, wy + 1],
      [wx - 1, wy],
    ];
    for (const [nx, ny] of neighbors) {
      if (nx < 0 || ny < 0 || nx >= state.width || ny >= state.height) continue;
      if (defendedTiles.has(ny * state.width + nx)) {
        total += 1;
        break;
      }
    }
  }

  if (!cozy && p.raiders.length > 0) {
    let conscripts = Math.floor(p.population * CONSCRIPTION_DEFENSE_FACTOR);
    if (p.outbreakActive && p.population > 0) {
      const sickFrac = Math.min(1, p.sickVillagers / p.population);
      conscripts = Math.floor(conscripts * (1 - sickFrac));
    }
    total += conscripts;
  }

  if (p.threatLevel > 0 && total > 0) {
    total = Math.floor(total * (1 + (p.threatLevel / 100) * 0.2));
  }

  return total;
}

export function resolveSiege(raidStrength: number, defenseStrength: number, rng: Rng, morale = 100): SiegeResult {
  const ratio = defenseStrength / Math.max(1, raidStrength);
  const moraleBonus = ((100 - clamp(morale, 0, 100)) / 100) * 0.25;
  const roll = rng.nextFloat();

  if (ratio >= 1.5) {
    return roll < 0.9 + moraleBonus * 0.4 ? "repelled" : "damage";
  }
  if (ratio >= 1.0) {
    const pRepel = 0.55 + moraleBonus;
    return roll < pRepel ? "repelled" : "damage";
  }
  if (ratio >= 0.5) {
    const pRepel = 0.2 + moraleBonus;
    if (roll < pRepel) return "repelled";
    return roll < 0.9 ? "damage" : "sacked";
  }
  const pSaved = 0.15 + moraleBonus;
  return roll < pSaved ? "damage" : "sacked";
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function isAtKeep(raider: RaiderState, state: SimState, p: PlayerState): boolean {
  for (const entity of state.buildingWorld.query("building")) {
    if (entity.building.ownerId !== p.id) continue;
    const b = entity.building;
    const def = getProductionDef(b.type);
    if (def?.isKeep !== true) continue;
    if (tileTouchesFootprint(raider.tileX, raider.tileY, b.x, b.y, b.w, b.h)) return true;
  }
  return false;
}

function isAtDefense(raider: RaiderState, state: SimState, p: PlayerState): boolean {
  const tx = raider.tileX;
  const ty = raider.tileY;
  const around: Array<[number, number]> = [
    [tx, ty],
    [tx, ty - 1],
    [tx + 1, ty],
    [tx, ty + 1],
    [tx - 1, ty],
  ];
  for (const [ax, ay] of around) {
    if (ax < 0 || ay < 0 || ax >= state.width || ay >= state.height) continue;
    if (p.wallTiles.has(ay * state.width + ax)) return true;
  }
  for (const entity of state.buildingWorld.query("building")) {
    if (entity.building.ownerId !== p.id) continue;
    const b = entity.building;
    const def = getProductionDef(b.type);
    if (def === undefined || def.defenseStrength === undefined) continue;
    if (tileTouchesFootprint(tx, ty, b.x, b.y, b.w, b.h)) return true;
  }
  return false;
}

function tileTouchesFootprint(tx: number, ty: number, bx: number, by: number, bw: number, bh: number): boolean {
  return tx >= bx - 1 && tx <= bx + bw && ty >= by - 1 && ty <= by + bh;
}

function applyRaidDamage(state: SimState, p: PlayerState, raidStrength: number, rng: Rng): void {
  const candidates: number[] = [];
  for (const entity of state.buildingWorld.query("building")) {
    if (entity.id === undefined) continue;
    if (entity.building.ownerId !== p.id) continue;
    const def = getProductionDef(entity.building.type);
    if (def?.isKeep === true) continue;
    if (def?.isHousing === true) continue;
    candidates.push(entity.id);
  }

  const loss = Math.min(candidates.length, raidStrength >= 30 ? 2 : 1 + rng.int(0, 2));
  for (let i = 0; i < loss && candidates.length > 0; i++) {
    const pickIdx = rng.int(0, candidates.length);
    const targetId = candidates[pickIdx]!;
    candidates.splice(pickIdx, 1);
    for (const entity of state.buildingWorld.query("building")) {
      if (entity.id !== targetId) continue;
      const b = entity.building;
      const def = getProductionDef(b.type);
      state.occupancy.remove({ x: b.x, y: b.y, w: b.w, h: b.h });
      for (let dy = 0; dy < b.h; dy++) {
        for (let dx = 0; dx < b.w; dx++) {
          const ttx = b.x + dx;
          const tty = b.y + dy;
          if (ttx < 0 || tty < 0 || ttx >= state.width || tty >= state.height) continue;
          const idx = tty * state.width + ttx;
          state.buildingTiles.delete(idx);
          p.wallTiles.delete(idx);
          p.gateTiles.delete(idx);
          if (def?.isRoad === true) state.roadGrid[idx] = 0;
        }
      }
      releaseWorkersAt(state, b.x, b.y, b.w, b.h);
      state.buildingState.delete(targetId);
      state.buildingWorld.despawn(entity);
      break;
    }
  }

  const popLoss = 1 + rng.int(0, 2);
  for (let i = 0; i < popLoss; i++) {
    if (!removeOneVillager(state, p)) break;
  }
  p.happiness = Math.max(0, p.happiness - 8);

  if (rng.nextFloat() < RAID_IGNITE_CHANCE) {
    const woodCandidates: Array<{ id: number; type: string }> = [];
    for (const entity of state.buildingWorld.query("building")) {
      if (entity.id === undefined || entity.building.ownerId !== p.id) continue;
      if (!FIRE_WOODEN_TYPES.has(entity.building.type)) continue;
      const fs = p.fireState.get(entity.id);
      if (fs?.burning === true || fs?.destroyed === true) continue;
      woodCandidates.push({ id: entity.id, type: entity.building.type });
    }
    if (woodCandidates.length > 0) {
      const pick = woodCandidates[rng.int(0, woodCandidates.length)]!;
      igniteBuildingById(state, p, pick.id, pick.type);
    }
  }

  state.connectivityDirty = true;
}

function applyCozyPilfer(state: SimState, p: PlayerState, raider: RaiderState, rng: Rng): number {
  const ratio = p.defensiveStrength / Math.max(1, raider.strength);
  const baseTheft = raider.strength * 0.5;
  const defenseFactor = 1 / (1 + ratio);
  const jitter = 0.8 + rng.nextFloat() * 0.4;
  let remaining = Math.max(0, Math.round(baseTheft * defenseFactor * jitter));

  let stolenTotal = 0;
  for (const good of COZY_PILFER_GOODS) {
    if (remaining <= 0) break;
    const have = p.stockpiles[good];
    if (have <= 0) continue;
    const take = Math.min(have, remaining);
    p.stockpiles[good] = have - take;
    remaining -= take;
    stolenTotal += take;
  }

  return stolenTotal;
}

export class SiegeResolutionSystem implements System {
  private readonly state: SimState;

  readonly name = "SiegeResolutionSystem";

  private readonly cozy: boolean;

  constructor(state: SimState, opts: { cozy?: boolean } = {}) {
    this.state = state;

    this.cozy = opts.cozy ?? true;
  }

  run(_ctx: SimContext): void {
    const state = this.state;

    for (const p of state.players) {
      p.defensiveStrength = computeDefensiveStrength(state, p, this.cozy);

      if (p.raiders.length === 0) continue;

      const toRemove: number[] = [];
      for (let i = 0; i < p.raiders.length; i++) {
        const raider = p.raiders[i]!;
        if (raider.resolved) {
          toRemove.push(i);
          continue;
        }

        if (raider.leaving === true) continue;

        if (raider.morale === undefined) raider.morale = 100;
        if (raider.defenseAtSpawn === undefined) raider.defenseAtSpawn = p.defensiveStrength;
        const gained = p.defensiveStrength - raider.defenseAtSpawn;
        if (gained > 0) {
          raider.morale = Math.max(0, raider.morale - gained * 2);
          raider.defenseAtSpawn = p.defensiveStrength;
        }

        const atKeep = isAtKeep(raider, state, p);
        const atDefense = isAtDefense(raider, state, p);

        const target = findCenterTarget(state, p);
        const exhaustedAtTarget =
          raider.pathStep >= raider.path.length &&
          raider.path.length > 0 &&
          Math.abs(raider.tileX - target.x) <= 2 &&
          Math.abs(raider.tileY - target.y) <= 2;

        if (!atKeep && !atDefense && !exhaustedAtTarget) continue;

        if (this.cozy) {
          const stolen = applyCozyPilfer(state, p, raider, state.rng.fork(`cozy-pilfer-${p.id}-${raider.id}`));
          p.happiness = Math.max(0, p.happiness - COZY_RAID_HAPPINESS_DIP);
          p.threatLevel = Math.max(0, p.threatLevel - 5);
          if (stolen > 0) {
            pushEvent(state, `Day ${state.day + 1}: Raid ${raider.id} made off with some goods and left.`);
          } else {
            pushEvent(state, `Day ${state.day + 1}: Raid ${raider.id} found little worth taking and left.`);
          }

          const walked = raider.path.slice(0, raider.pathStep).reverse();
          if (walked.length > 0) {
            raider.leaving = true;
            raider.path = walked;
            raider.pathStep = 0;
          } else {
            raider.resolved = true;
            toRemove.push(i);
          }
          continue;
        }

        const result = resolveSiege(
          raider.strength,
          p.defensiveStrength,
          state.rng.fork(`siege-${p.id}-${raider.id}`),
          raider.morale,
        );
        raider.resolved = true;

        if (result === "repelled") {
          p.threatLevel = Math.max(0, p.threatLevel - 10);
          pushEvent(state, `Day ${state.day + 1}: Raid ${raider.id} REPELLED! Defense held.`);
        } else if (result === "damage") {
          applyRaidDamage(state, p, raider.strength, state.rng.fork(`raid-damage-${raider.id}`));
          pushEvent(state, `Day ${state.day + 1}: Raid ${raider.id} caused DAMAGE! Buildings lost.`);
        } else {
          applyRaidDamage(state, p, raider.strength * 2, state.rng.fork(`raid-damage-${raider.id}`));
          if (atKeep) {
            p.keepSacked = true;
            p.gameOver = true;
            pushEvent(state, `Day ${state.day + 1}: THE KEEP IS SACKED! Game over.`);
          } else {
            pushEvent(state, `Day ${state.day + 1}: Raid ${raider.id} sacked outer defenses!`);
          }
        }
        toRemove.push(i);
      }

      for (let i = toRemove.length - 1; i >= 0; i--) {
        p.raiders.splice(toRemove[i]!, 1);
      }
    }
  }
}

function findCenterTarget(state: SimState, p: PlayerState): { x: number; y: number } {
  if (p.keepPosition !== null) return p.keepPosition;
  return { x: Math.floor(state.width / 2), y: Math.floor(state.height / 2) };
}
