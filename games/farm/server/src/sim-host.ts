import { bootstrapSim } from "@farm/sim-core/sim-bootstrap";
import { buildStaticLayerGrid } from "@farm/sim-core/render-systems";
import { WORLD_WIDTH, WORLD_HEIGHT } from "@farm/sim-core/world/regions";
import {
  buildRenderSnapshot,
  HIGHLIGHT_THRESHOLD,
  observeFarmers,
  SnapshotSpriteState,
} from "@farm/sim-core/snapshot-builder";
import { ONT_SIMULATION, type ShockBody, seasonForDay, type Season } from "@farm/sim-core/protocols";
import { shouldStopSkip, SKIP_MAX_DAYS } from "@farm/sim-core/sim-worker-skip";
import type {
  SimInbound,
  SimOutbound,
  SimInitMsg,
  SimStaticLayerMsg,
  SimSnapshotMsg,
  SimProfileMsg,
  SimFaultMsg,
} from "@farm/sim-core/protocol";
import type { SnapshotShock } from "@farm/sim-core/snapshot";
import { createPathfinderFromBytes, Profiler } from "@engine/core";
import type { BootedSim, PathfinderLike } from "@farm/sim-core/sim-bootstrap";
import type { Scheduler } from "@engine/core/sim";
import { TILE } from "@engine/core/render";
const PROFILE_REPORT_EVERY = 60;
const MAX_SPEED_MULTIPLIER = 8;
const MIN_TICK_RATE_HZ = 1;
const MAX_TICK_RATE_HZ = 60;

const SKIP_SLICE_BUDGET_MS = 12;

export type SendFn = (msg: SimOutbound) => void;

export function isValidSwapIndex(i: number, length: number): boolean {
  return Number.isInteger(i) && i >= 0 && i < length;
}

function clampTickRateHz(hz: number): number {
  if (!Number.isFinite(hz)) return MIN_TICK_RATE_HZ;
  return Math.min(MAX_TICK_RATE_HZ, Math.max(MIN_TICK_RATE_HZ, hz));
}

interface RunLoop {
  advance: () => void;
  publish: () => void;
  sliceEnds: () => boolean;
  eventFeed: BootedSim["eventFeed"];
}

export interface SimHostOptions {
  pathfinder?: PathfinderLike | null;

  now?: () => number;

  pathfinderWasm?: ArrayBuffer | null;

  onSchedulerReady?: (scheduler: Scheduler) => void;
}

export class SimHost {
  private readonly send: SendFn;
  private readonly opts: SimHostOptions;

  private intervalId: ReturnType<typeof setInterval> | null = null;
  private stopped = false;

  private paused = false;
  private speedMultiplier = 1;
  private pendingStep = false;
  private skipTicksRemaining = 0;

  private readonly profiler = new Profiler();

  private run: RunLoop | null = null;
  private applyInput:
    | ((
        moveX: "left" | "right" | null,
        moveY: "up" | "down" | null,
        action: boolean,
        selectSlot: number | null,
        actionTile: { x: number; y: number } | null,
      ) => void)
    | null = null;
  private applySwapSlots: ((a: number, b: number) => void) | null = null;

  private ticksPerDay = 1200;

  constructor(send: SendFn, opts: SimHostOptions = {}) {
    this.send = send;
    this.opts = opts;
  }

  handleInbound(msg: SimInbound): void {
    if (typeof msg !== "object" || msg === null) return;
    switch (msg.type) {
      case "stop":
        this.stop();
        return;
      case "pause":
        this.skipTicksRemaining = 0;
        this.paused = msg.paused;
        return;
      case "speed":
        this.skipTicksRemaining = 0;
        this.speedMultiplier =
          Number.isFinite(msg.multiplier) && msg.multiplier >= 1
            ? Math.min(MAX_SPEED_MULTIPLIER, Math.floor(msg.multiplier))
            : 1;
        return;
      case "step":
        this.skipTicksRemaining = 0;
        this.pendingStep = true;
        return;
      case "profile":
        this.profiler.enabled = msg.enabled;
        if (!msg.enabled) this.profiler.reset();
        return;
      case "input":
        this.applyInput?.(msg.moveX, msg.moveY, msg.action, msg.selectSlot, msg.actionTile ?? null);
        return;
      case "swap-slots":
        this.applySwapSlots?.(msg.a, msg.b);
        return;
      case "skipToHighlight":
        if (this.skipTicksRemaining === 0) this.skipTicksRemaining = SKIP_MAX_DAYS * this.ticksPerDay;
        return;
      case "init":
        void this.start(msg);
        return;
    }
  }

  stop(): void {
    this.stopped = true;
    this.skipTicksRemaining = 0;
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  private async resolvePathfinder(init: SimInitMsg): Promise<PathfinderLike | null> {
    if (this.opts.pathfinder) return this.opts.pathfinder;
    const bytes = this.opts.pathfinderWasm ?? init.pathfinderWasm ?? null;
    if (bytes) {
      try {
        return await createPathfinderFromBytes(bytes);
      } catch (e) {
        console.warn("[sim-host] pathfinder failed to load:", e);
      }
    }
    return null;
  }

  private async start(init: SimInitMsg): Promise<void> {
    try {
      await this.startUnsafe(init);
    } catch (err) {
      console.error("[sim-host] start() faulted; run did not start", err);
      this.sendFault(-1, err);
      this.stop();
    }
  }

  private sendFault(tick: number, err: unknown): void {
    const faultMsg: SimFaultMsg = {
      type: "fault",
      tick,
      message: err instanceof Error ? err.message : String(err),
    };
    this.send(faultMsg);
  }

  private async startUnsafe(init: SimInitMsg): Promise<void> {
    const { seed, ticksPerDay, maxDays, tickRateHz } = init;
    this.ticksPerDay = ticksPerDay;

    const pathfinder = await this.resolvePathfinder(init);
    if (this.stopped) return;

    const { world, bus, scheduler, dayClock, meetIndicators, eventFeed, runHistory, rivalry } = bootstrapSim({
      seed,
      ticksPerDay,
      maxDays,
      pathfinder,
    });

    this.opts.onSchedulerReady?.(scheduler);

    this.applyInput = (moveX, moveY, action, selectSlot, actionTile) => {
      for (const e of world.query("player")) {
        e.player.pendingMoveX = moveX;
        e.player.pendingMoveY = moveY;
        if (action) e.player.pendingAction = true;
        if (selectSlot !== null) e.player.selectedSlot = selectSlot;
        e.player.pendingActionTile = actionTile;
        break;
      }
    };

    this.applySwapSlots = (a, b) => {
      for (const e of world.query("player")) {
        const slots = e.player.itemSlots;
        if (!slots) break;
        if (!isValidSwapIndex(a, slots.length) || !isValidSwapIndex(b, slots.length)) break;
        const [slotA, slotB] = [slots[a], slots[b]];
        if (slotA === undefined || slotB === undefined) break;
        slots[a] = slotB;
        slots[b] = slotA;
        break;
      }
    };

    let lastBakedSeason = seasonForDay(dayClock.day);
    const postStaticLayer = (season: Season): void => {
      const staticMsg: SimStaticLayerMsg = {
        type: "static-layer",
        grid: buildStaticLayerGrid(world, season),
        worldWidthPx: WORLD_WIDTH * TILE,
        worldHeightPx: WORLD_HEIGHT * TILE,
        season,
      };
      this.send(staticMsg);
    };
    postStaticLayer(lastBakedSeason);

    let pendingShock: SnapshotShock | null = null;
    bus.subscribeOntology(ONT_SIMULATION.SHOCK, (busMsg) => {
      const b = busMsg.body as unknown as ShockBody;
      pendingShock = {
        kind: b.kind,
        day: b.day,
        targetFarmerId: b.targetFarmerId,
        targetName: b.targetName,
        plotsWiped: b.plotsWiped,
      };
    });

    let tick = -1;
    let profileDue = false;

    const spriteState = new SnapshotSpriteState();

    const haltOnFault = (work: () => void): void => {
      try {
        work();
      } catch (err) {
        console.error(`[sim] tick ${tick} faulted; halting run`, err);
        this.sendFault(tick, err);
        this.stop();
      }
    };

    const advance = (): void => {
      tick += 1;
      if (tick % PROFILE_REPORT_EVERY === 0) profileDue = true;

      for (const e of world.query("transform")) {
        e.transform.prevX = e.transform.x;
        e.transform.prevY = e.transform.y;
      }

      this.profiler.time("tick", () => scheduler.tick({ tick }));
      bus.notifySubscribers();
      observeFarmers(world, tick, spriteState);
    };

    const publish = (): void => {
      const snapshot = this.profiler.time("snapshot.build", () =>
        buildRenderSnapshot(
          world,
          dayClock,
          meetIndicators,
          eventFeed,
          tick,
          maxDays,
          pendingShock,
          runHistory.history(),
          rivalry,
          spriteState,
        ),
      );

      pendingShock = null;

      if (this.profiler.enabled) {
        this.profiler.add("snapshot.bytes", JSON.stringify(snapshot).length);
      }

      const snapshotMsg: SimSnapshotMsg = { type: "snapshot", snapshot };
      this.send(snapshotMsg);

      const seasonNow = seasonForDay(dayClock.day);
      if (seasonNow !== lastBakedSeason) {
        lastBakedSeason = seasonNow;
        postStaticLayer(seasonNow);
      }

      if (this.profiler.enabled && profileDue) {
        const profileMsg: SimProfileMsg = {
          type: "profile",
          tick,
          report: this.profiler.report(),
        };
        this.send(profileMsg);
      }
      profileDue = false;

      if (snapshot.gameOver) this.stop();
    };

    this.run = {
      advance: () => haltOnFault(advance),
      publish: () => haltOnFault(publish),
      sliceEnds: () => dayClock.day >= maxDays || seasonForDay(dayClock.day) !== lastBakedSeason,
      eventFeed,
    };

    const msPerTick = 1000 / clampTickRateHz(tickRateHz);
    this.intervalId = setInterval(() => this.onInterval(), msPerTick);
  }

  private onInterval(): void {
    const { run } = this;
    if (this.stopped || run === null) return;

    if (this.skipTicksRemaining > 0) {
      this.runSkipSlice(run);
      return;
    }

    if (this.paused) {
      if (this.pendingStep) {
        this.pendingStep = false;
        this.runOneTick(run);
      }
      return;
    }

    for (let i = 0; i < this.speedMultiplier && !this.stopped; i += 1) {
      this.runOneTick(run);
    }
  }

  private runOneTick(run: RunLoop): void {
    run.advance();
    if (!this.stopped) run.publish();
  }

  private runSkipSlice(run: RunLoop): void {
    const now = this.opts.now ?? (() => performance.now());
    const deadline = now() + SKIP_SLICE_BUDGET_MS;

    do {
      const seq = run.eventFeed.eventsSeq();
      run.advance();
      if (this.stopped) return;
      this.skipTicksRemaining -= 1;
      if (shouldStopSkip(seq, run.eventFeed.eventsSeq(), run.eventFeed.recent(), HIGHLIGHT_THRESHOLD)) {
        this.skipTicksRemaining = 0;
      }
    } while (this.skipTicksRemaining > 0 && !run.sliceEnds() && now() < deadline);

    run.publish();
  }

  skipTicksPending(): number {
    return this.skipTicksRemaining;
  }
}
