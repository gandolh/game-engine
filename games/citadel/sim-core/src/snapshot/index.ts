import type { BarterOffer } from "../barter-offer";

export interface BuildingSnapshot {
  readonly type: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly connected: boolean;
  readonly outputBuffer: number;
  readonly workerCount: number;
  readonly occupancy: number;
  readonly ownerId: number;
  readonly onFire: boolean;
  readonly burning: boolean;
  readonly level: number;
  readonly lacksFaith: boolean;
  readonly lacksSafety: boolean;
  readonly lacksGoods: boolean;
  readonly mood: number;
  readonly wellServed: boolean;
}

export interface VillagerSnapshot {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly fsm: string;
  readonly carryGood: string | null;
  readonly job: string;
  readonly mood: number;
}

export interface RaiderSnapshot {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly strength: number;
}

export interface ArmySnapshot {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly strength: number;
  readonly attackerId: number;
  readonly targetPlayerId: number;
}

export interface RenderSnapshot {
  readonly tick: number;
  readonly localPlayerId: number;
  readonly isHost: boolean;
  readonly day: number;
  readonly season: string;
  readonly speed: number;
  readonly paused: boolean;
  readonly buildings: readonly BuildingSnapshot[];
  readonly villagers: readonly VillagerSnapshot[];
  readonly stockpiles: Readonly<Record<string, number>>;
  readonly population: number;
  readonly popCap: number;
  readonly foodSurplus: number;
  readonly gameOver: boolean;
  readonly recentEvents: readonly string[];
  readonly eventsSeq: number;
  readonly happiness: number;
  readonly faithCoverage: number;
  readonly safetyCoverage: number;
  readonly goodsCoverage: number;
  readonly activeDecrees: readonly string[];
  readonly traderPresent: boolean;
  readonly traderOffers: readonly BarterOffer[];
  readonly raiders: readonly RaiderSnapshot[];
  readonly armies: readonly ArmySnapshot[];
  readonly threatLevel: number;
  readonly nextRaidDay: number;
  readonly defensiveStrength: number;
  readonly keepPresent: boolean;
  readonly keepSacked: boolean;
  readonly sickVillagers: number;
  readonly outbreakActive: boolean;
  readonly activeFires: number;
  readonly tier: string;
  readonly peakTier: string;
  readonly reliefReserve: number;
  readonly allHomesCovered: boolean;
}

export interface CitadelTown {
  readonly people: number;
  /** Roads and bridges are left out. */
  readonly buildings: number;
}

export interface CitadelSave {
  readonly version: 1;
  readonly seed: number;
  readonly ticksPerDay: number;
  readonly startDay: number;
  readonly currentTick: number;
  readonly commandLog: ReadonlyArray<{ tick: number; command: CitadelCommand }>;
  readonly chargeBuildCost?: boolean;
  readonly cozyThreats?: boolean;
  readonly enableArmy?: boolean;
  readonly multiplayer?: boolean;
  readonly worldWidth?: number;
  readonly worldHeight?: number;
  readonly seedTown?: boolean;
  readonly deferThreatsUntilBuildings?: number;
  readonly startingStock?: Readonly<Record<string, number>>;
  /** How large the town was when saved. A save made before the field has none. */
  readonly town?: CitadelTown;
}

export interface RosterEntry {
  readonly playerId: number;
  readonly alive: boolean;
}

export type WorkerOutbound =
  | { type: "snapshot"; snapshot: RenderSnapshot; postMs?: number }
  | { type: "ready" }
  | { type: "save-data"; save: CitadelSave }
  | { type: "loaded"; town: CitadelTown }
  | { type: "load-failed" }
  | { type: "roster"; players: readonly RosterEntry[] }
  | { type: "presence"; playerId: number; cursorX: number; cursorY: number; tool: string }
  | { type: "emote"; playerId: number; emote: string };

export type WorkerInbound =
  | {
      type: "init";
      seed: number;
      ticksPerDay: number;
      worldWidth?: number;
      worldHeight?: number;
      mode?: "cozy" | "challenge";
    }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "speed"; multiplier: number }
  | { type: "command"; command: CitadelCommand }
  | { type: "request-save" }
  | { type: "load-save"; save: CitadelSave }
  | { type: "presence"; cursorX: number; cursorY: number; tool: string }
  | { type: "emote"; emote: string };

export type CitadelCommand =
  | { type: "placeBuilding"; payload: { buildingType: string; x: number; y: number } }
  | { type: "demolish"; payload: { x: number; y: number } }
  | { type: "placeRoad"; payload: { tiles: Array<{ x: number; y: number }> } }
  | { type: "placeWall"; payload: { tiles: Array<{ x: number; y: number }> } }
  | { type: "setDecree"; payload: { decree: string; active: boolean } }
  | { type: "trade"; payload: BarterOffer }
  | { type: "upgradeBuilding"; payload: { x: number; y: number } }
  | { type: "launchAttack"; payload: { targetX: number; targetY: number; strength: number } }
  | { type: "gift"; payload: { to: number; good: string; amount: number } }
  | { type: "setActivePlayer"; payload: { id: number } };
