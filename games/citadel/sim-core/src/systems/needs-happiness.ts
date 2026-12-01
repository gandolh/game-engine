import type { System, SimContext } from "@engine/core";
import type { SimState, PlayerState } from "../sim-state";
import { SERVICE_RADII, manhattanDist } from "../entities/building";

const FESTIVAL_HAPPINESS_BONUS = 15;

const PER_NEED_HAPPINESS = 20;

const HAPPINESS_RECOVERY_RATE = 0.45;
const HAPPINESS_DECAY_RATE = 0.3;

function easeHappiness(prior: number, target: number): number {
  const rate = target >= prior ? HAPPINESS_RECOVERY_RATE : HAPPINESS_DECAY_RATE;
  const eased = prior + (target - prior) * rate;
  let result = Math.max(0, Math.min(100, Math.round(eased)));
  if (result !== target && Math.abs(target - result) <= 1) result = target;
  return result;
}

const SAFETY_PROVIDERS: ReadonlySet<string> = new Set(["watchpost", "tower", "garrison", "keep", "town-hall"]);

export class NeedsHappinessSystem implements System {
  private readonly state: SimState;
  private readonly ticksPerDay: number;

  readonly name = "NeedsHappinessSystem";

  constructor(state: SimState, ticksPerDay: number) {
    this.state = state;
    this.ticksPerDay = ticksPerDay;
  }

  run(ctx: SimContext): void {
    if (ctx.tick === 0 || ctx.tick % this.ticksPerDay !== 0) return;
    this._computeNeeds();
  }

  private _computeNeeds(): void {
    for (const p of this.state.players) {
      this._computeNeedsFor(p);
    }
  }

  private _computeNeedsFor(p: PlayerState): void {
    const state = this.state;
    const buildings = [...state.buildingWorld.query("building")];

    type ServicePoint = { cx: number; cy: number; radius: number };

    const houses: Array<{ cx: number; cy: number; id: number | undefined }> = [];
    const chapels: ServicePoint[] = [];
    const watchposts: ServicePoint[] = [];
    const markets: ServicePoint[] = [];
    const squares: ServicePoint[] = [];

    for (const entity of buildings) {
      if (entity.building.ownerId !== p.id) continue;
      const b = entity.building;
      const cx = b.x + Math.floor(b.w / 2);
      const cy = b.y + Math.floor(b.h / 2);
      const radius = SERVICE_RADII[b.type] ?? 0;

      if (b.type === "house") {
        houses.push({ cx, cy, id: entity.id });
      } else if (b.type === "chapel") {
        chapels.push({ cx, cy, radius });
      } else if (b.type === "public-square") {
        squares.push({ cx, cy, radius });
      } else if (SAFETY_PROVIDERS.has(b.type)) {
        watchposts.push({ cx, cy, radius });
      } else if (b.type === "market") {
        markets.push({ cx, cy, radius });
      }
    }

    if (houses.length === 0) {
      p.faithCoverage = 0;
      p.safetyCoverage = 0;
      p.goodsCoverage = 0;
      this._updateHappiness(p, 0);
      return;
    }

    const hasGoods = p.stockpiles.bread > 0 || p.stockpiles.grain > 0;

    let faithMet = 0;
    let safetyMet = 0;
    let goodsMet = 0;
    let festivalMet = 0;

    for (const house of houses) {
      const hasFaith = chapels.some((c) => manhattanDist(house.cx, house.cy, c.cx, c.cy) <= c.radius);
      const hasSafety = watchposts.some((w) => manhattanDist(house.cx, house.cy, w.cx, w.cy) <= w.radius);
      const hasGoodsAccess = hasGoods && markets.some((m) => manhattanDist(house.cx, house.cy, m.cx, m.cy) <= m.radius);
      const hasFestival = squares.some((s) => manhattanDist(house.cx, house.cy, s.cx, s.cy) <= s.radius);

      if (hasFaith) faithMet++;
      if (hasSafety) safetyMet++;
      if (hasGoodsAccess) goodsMet++;
      if (hasFestival) festivalMet++;

      if (house.id !== undefined) {
        const rs = state.buildingState.get(house.id);
        if (rs !== undefined) {
          rs.lacksFaith = !hasFaith;
          rs.lacksSafety = !hasSafety;
          rs.lacksGoods = !hasGoodsAccess;
          let moodTarget = 40;
          if (hasFaith) moodTarget += PER_NEED_HAPPINESS;
          if (hasSafety) moodTarget += PER_NEED_HAPPINESS;
          if (hasGoodsAccess) moodTarget += PER_NEED_HAPPINESS;
          if (hasFestival) moodTarget += FESTIVAL_HAPPINESS_BONUS;
          rs.mood = easeHappiness(rs.mood ?? 40, moodTarget);
        }
      }
    }

    p.faithCoverage = faithMet / houses.length;
    p.safetyCoverage = safetyMet / houses.length;
    p.goodsCoverage = goodsMet / houses.length;

    this._updateHappiness(p, festivalMet / houses.length);
  }

  private _updateHappiness(p: PlayerState, festivalCoverage: number): void {
    let h = 40;
    h += p.faithCoverage * PER_NEED_HAPPINESS;
    h += p.safetyCoverage * PER_NEED_HAPPINESS;
    h += p.goodsCoverage * PER_NEED_HAPPINESS;

    if (p.foodSurplus > 0) h += Math.min(10, p.foodSurplus * 2);
    if (p.foodSurplus < 0) h += Math.max(-15, p.foodSurplus * 3);

    h += festivalCoverage * FESTIVAL_HAPPINESS_BONUS;

    const target = Math.max(0, Math.min(100, Math.round(h)));
    p.happiness = easeHappiness(p.happiness, target);
  }
}
