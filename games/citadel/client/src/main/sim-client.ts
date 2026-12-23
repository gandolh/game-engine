import { MAX_ZOOM } from "@engine/core";
import type {
  BuildingSnapshot,
  VillagerSnapshot,
  RaiderSnapshot,
  RenderSnapshot,
  BarterOffer,
} from "@citadel/sim-core";
import { clampZoom } from "../render/citadel-renderer";
import { followReleaseId } from "../render/citadel-fx";
import { shouldIngestSnapshot } from "../render/entity-interp";
import { newEventsSince } from "../ui/toast";
import { CitadelSimClient } from "../worker/sim-client";
import { CitadelServerClient } from "../worker/server-client";
import { toasts, citadelAudio } from "./hud-wiring";
import { villagerInterp, raiderInterp } from "./fx";
import { followId, setFollowId, villagerMirror } from "./follow";
import { camera, iso, inputReady } from "./renderer-state";

export const useServer = typeof location !== "undefined" && new URLSearchParams(location.search).has("mp");
export const CHARGE_BUILD_COST = !useServer;
export const client: CitadelSimClient | CitadelServerClient = useServer
  ? new CitadelServerClient()
  : new CitadelSimClient();

export let paused = false;
export let speed = 1;
export let isHost = true;
export let day = 1;
export let tick = 0;
export let season = "spring";
export let tier = "Hamlet";
export let peakTier = "Hamlet";
export let population = 0;
export let popCap = 0;
export let localPlayerId = 0;
export let stockpiles: Readonly<Record<string, number>> = {};
export let foodSurplus = 0;
export let happiness = 40;
export let events: readonly string[] = [];

export let traderPresent = false;
export let traderOffersList: readonly BarterOffer[] = [];

export let threatLevel = 0;
export let defensiveStrength = 0;
export let keepPresent = false;
export let keepSacked = false;
export let nextRaidDay = -1;
export let sickVillagers = 0;
export let outbreakActive = false;
export let activeFires = 0;
export let gameOver = false;
/** A lost town runs on in a hidden tab, so this is the day of the loss, not today. */
export let gameOverDay = 1;
export function markTownLoaded(): void {
  gameOverDay = day;
}

export function togglePause(): void {
  if (!isHost) return;
  if (paused) {
    client.resume();
  } else {
    client.pause();
  }
}
export function setSpeedAndResume(n: number): void {
  if (!isHost) return;
  client.setSpeed(n);
  if (paused) client.resume();
}

export let latestSnapshot: RenderSnapshot | null = null;
export let openingFramed = false;
export function markOpeningFramed(): void {
  openingFramed = true;
}

let lastSeenEventsSeq: number | null = null;
let prevAllHomesCovered: boolean | null = null;

export let currentBuildings: readonly BuildingSnapshot[] = [];
export let currentVillagers: readonly VillagerSnapshot[] = [];
export let currentRaiders: readonly RaiderSnapshot[] = [];

// exported read-only.
export let lastSnapshotMs = 0;
export let snapshotIntervalMs = 0;
let lastIngestedTick: number | null = null;

client.onSnapshot((snap) => {
  latestSnapshot = snap;
  tick = snap.tick;
  paused = snap.paused;
  speed = snap.speed;
  isHost = snap.isHost;
  day = snap.day + 1;
  season = snap.season;
  tier = snap.tier;
  peakTier = snap.peakTier;
  population = snap.population;
  popCap = snap.popCap;
  stockpiles = snap.stockpiles;
  foodSurplus = snap.foodSurplus;
  events = snap.recentEvents;
  for (const e of newEventsSince(lastSeenEventsSeq, snap.eventsSeq, events)) {
    toasts.push(e, performance.now());
    citadelAudio.onEvent(e);
  }
  lastSeenEventsSeq = snap.eventsSeq;
  if (prevAllHomesCovered === null) {
    prevAllHomesCovered = snap.allHomesCovered;
  } else if (snap.allHomesCovered && !prevAllHomesCovered) {
    toasts.push("Every home is prospering.", performance.now());
    prevAllHomesCovered = true;
  } else if (!snap.allHomesCovered && prevAllHomesCovered) {
    prevAllHomesCovered = false;
  }
  currentBuildings = snap.buildings;
  if (!useServer && !openingFramed && inputReady) {
    const seeded = currentBuildings.filter((b) => b.type !== "road" && b.type !== "bridge");
    if (seeded.length > 0) {
      const cx = seeded.reduce((sum, b) => sum + (b.x + b.w / 2), 0) / seeded.length;
      const cy = seeded.reduce((sum, b) => sum + (b.y + b.h / 2), 0) / seeded.length;
      const c = iso.tileToIso(cx, cy);
      camera.setCenter(c.x, c.y);
      camera.setZoom(clampZoom(MAX_ZOOM));
      openingFramed = true;
    }
  }
  currentVillagers = snap.villagers;
  localPlayerId = snap.localPlayerId;
  happiness = snap.happiness;
  traderPresent = snap.traderPresent;
  traderOffersList = snap.traderOffers;
  currentRaiders = snap.raiders;
  if (shouldIngestSnapshot(lastIngestedTick, snap.tick)) {
    lastIngestedTick = snap.tick;
    const nowMs = performance.now();
    if (lastSnapshotMs > 0) {
      const dt = nowMs - lastSnapshotMs;
      const clamped = Math.min(dt, 1000);
      snapshotIntervalMs = snapshotIntervalMs === 0 ? clamped : snapshotIntervalMs * 0.6 + clamped * 0.4;
    }
    lastSnapshotMs = nowMs;
    villagerInterp.ingest(currentVillagers);
    raiderInterp.ingest(currentRaiders);
  }
  threatLevel = snap.threatLevel;
  defensiveStrength = snap.defensiveStrength;
  keepPresent = snap.keepPresent;
  keepSacked = snap.keepSacked;
  nextRaidDay = snap.nextRaidDay;
  sickVillagers = snap.sickVillagers;
  outbreakActive = snap.outbreakActive;
  activeFires = snap.activeFires;
  if (snap.gameOver && !gameOver) gameOverDay = day;
  gameOver = snap.gameOver;

  const stillFollowing = followReleaseId(followId, currentVillagers);
  if (followId !== null && stillFollowing === null) villagerMirror?.update(null);
  setFollowId(stillFollowing);
});
