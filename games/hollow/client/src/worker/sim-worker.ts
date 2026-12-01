import { createTickPump } from "@engine/core/runtime";
import { bootstrapHollowSim } from "@hollow/sim-core/sim-bootstrap";
import type { HollowSnapshot } from "@hollow/sim-core/sim-bootstrap";
import { createChronicle, MetricsSampler, type ChronicleEvent, type MetricsRow } from "@hollow/sim-core/observe";
import type { LineageEntry } from "@hollow/sim-core/lineage";
import { personaSeedToSimOptions, applyPersonaSeed, type PersonaSeed } from "@hollow/sim-core/persona";
import { ONT_SHOCK, type Shock, type Intervention } from "@hollow/sim-core/protocols";
import type { InspectDetail } from "../inspect-detail";
import { buildInspectDetail } from "./inspect";
import { advanceChronicleCursor } from "./chronicle-cursor";
import { normalizeSpeedMultiplier, type SpeedMultiplier } from "../time-control";

export interface WorkerInitMessage {
  type: "init";
  seed: number;
  ticksPerDay: number;
  persona?: PersonaSeed;
  replayLog?: Intervention[];
}

export interface WorkerInspectMessage {
  type: "inspect";
  agentId: number;
}

export interface WorkerRequestLineageMessage {
  type: "requestLineage";
}

export interface WorkerSetPausedMessage {
  type: "setPaused";
  paused: boolean;
}

export interface WorkerSetSpeedMessage {
  type: "setSpeed";
  multiplier: number;
}

export interface WorkerStepMessage {
  type: "step";
}

export interface WorkerShockMessage {
  type: "shock";
  shock: Shock;
}

export interface WorkerRequestInterventionsMessage {
  type: "requestInterventions";
}

export type WorkerInbound =
  | WorkerInitMessage
  | WorkerInspectMessage
  | WorkerRequestLineageMessage
  | WorkerSetPausedMessage
  | WorkerSetSpeedMessage
  | WorkerStepMessage
  | WorkerShockMessage
  | WorkerRequestInterventionsMessage;

export type WorkerOutbound =
  | { type: "ready" }
  | { type: "snapshot"; snapshot: HollowSnapshot; postMs?: number }
  | { type: "inspectResult"; agentId: number; detail: InspectDetail | null }
  | { type: "events"; events: ChronicleEvent[] }
  | { type: "metrics"; row: MetricsRow }
  | { type: "lineage"; entries: LineageEntry[] }
  | { type: "interventions"; log: Intervention[] };

const BASE_TICK_HZ = 20;

let simResult: ReturnType<typeof bootstrapHollowSim> | null = null;
let lastPostMs: number | null = null;
let chronicle: ReturnType<typeof createChronicle> | null = null;
let metricsSampler: MetricsSampler | null = null;
let ticksPerDay = 0;
let postedEventCount = 0;

let paused = false;
let speedMultiplier: SpeedMultiplier = 1;

const shockEventBuffer: ChronicleEvent[] = [];
let postedShockEventCount = 0;

function bodyTick(body: Record<string, unknown>): number {
  const t = body["tick"];
  return typeof t === "number" ? t : 0;
}

function subscribeShockEvents(): void {
  if (simResult === null) return;
  for (const ontology of Object.values(ONT_SHOCK)) {
    simResult.bus.subscribeOntology(ontology, (msg) => {
      shockEventBuffer.push({ tick: bodyTick(msg.body), ontology, ...msg.body });
    });
  }
}

function postSnapshot(): void {
  if (simResult === null) return;
  const snapshot = simResult.getSnapshot();
  const t0 = performance.now();
  self.postMessage({
    type: "snapshot",
    snapshot,
    ...(lastPostMs !== null ? { postMs: lastPostMs } : {}),
  } satisfies WorkerOutbound);
  lastPostMs = performance.now() - t0;
}

function postNewEvents(): void {
  if (chronicle === null) return;
  const chronicleEvents = chronicle.events();
  const cursor = advanceChronicleCursor(chronicleEvents.length, chronicle.droppedCount(), postedEventCount);
  const newChronicle = chronicleEvents.slice(cursor.startIndex);
  postedEventCount = cursor.captured;

  const newShock = shockEventBuffer.length > postedShockEventCount ? shockEventBuffer.slice(postedShockEventCount) : [];
  postedShockEventCount = shockEventBuffer.length;

  if (newChronicle.length === 0 && newShock.length === 0) return;
  const merged = [...newChronicle, ...newShock].sort((a, b) => a.tick - b.tick);
  self.postMessage({ type: "events", events: merged } satisfies WorkerOutbound);
}

function sampleAndPostMetrics(year: number): void {
  if (simResult === null || chronicle === null || metricsSampler === null) return;
  const row = metricsSampler.sample(simResult, chronicle, year);
  self.postMessage({ type: "metrics", row } satisfies WorkerOutbound);
}

function postInterventions(): void {
  if (simResult === null) return;
  self.postMessage({ type: "interventions", log: [...simResult.interventionLog] } satisfies WorkerOutbound);
}

function tickOnce(): void {
  if (simResult === null) return;
  simResult.tick();
  const tick = simResult.tickCount;
  if (ticksPerDay > 0 && tick % ticksPerDay === 0) sampleAndPostMetrics(tick / ticksPerDay);
}

function tickBatch(count: number): void {
  for (let i = 0; i < count; i++) tickOnce();
}

const pump = createTickPump({
  hz: BASE_TICK_HZ,
  getBatchSize: () => (paused ? 0 : speedMultiplier),
  onTick: tickOnce,
  onFire: (ticksThisFire) => {
    if (ticksThisFire === 0) return;
    postSnapshot();
    postNewEvents();
  },
});

self.onmessage = (event: MessageEvent<WorkerInbound>) => {
  const msg = event.data;
  switch (msg.type) {
    case "init": {
      const baseOpts = { seed: msg.seed, ticksPerDay: msg.ticksPerDay };
      const personaOpts = msg.persona ? personaSeedToSimOptions(msg.persona) : {};
      simResult = bootstrapHollowSim({ ...baseOpts, ...personaOpts });
      if (msg.persona) applyPersonaSeed(simResult, msg.persona);
      if (msg.replayLog) simResult.loadInterventionLog(msg.replayLog);

      ticksPerDay = msg.ticksPerDay;
      paused = false;
      speedMultiplier = 1;
      chronicle = createChronicle(simResult.bus);
      metricsSampler = new MetricsSampler();
      postedEventCount = 0;
      shockEventBuffer.length = 0;
      postedShockEventCount = 0;
      subscribeShockEvents();

      const ready: WorkerOutbound = { type: "ready" };
      self.postMessage(ready);
      sampleAndPostMetrics(0);
      postInterventions();
      pump.start();
      break;
    }
    case "inspect": {
      if (simResult === null) break;
      const currentTick = simResult.tickCount;
      const detail = buildInspectDetail(simResult, currentTick, msg.agentId);
      self.postMessage({ type: "inspectResult", agentId: msg.agentId, detail } satisfies WorkerOutbound);
      break;
    }
    case "requestLineage": {
      if (simResult === null) break;
      const entries = simResult.lineage.all();
      self.postMessage({ type: "lineage", entries } satisfies WorkerOutbound);
      break;
    }
    case "setPaused": {
      paused = msg.paused;
      break;
    }
    case "setSpeed": {
      speedMultiplier = normalizeSpeedMultiplier(msg.multiplier);
      break;
    }
    case "step": {
      tickBatch(1);
      postSnapshot();
      postNewEvents();
      break;
    }
    case "shock": {
      if (simResult === null) break;
      simResult.scheduleShock(msg.shock);
      postInterventions();
      break;
    }
    case "requestInterventions": {
      postInterventions();
      break;
    }
  }
};
