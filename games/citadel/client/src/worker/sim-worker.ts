import { bootstrapSim, loadFromSave } from "@citadel/sim-core/sim-bootstrap";
import type { WorkerInbound, WorkerOutbound } from "@citadel/sim-core/snapshot";
import { createTickPump } from "@engine/core/runtime";

let paused = false;
let speed = 1;
let tick = 0;
let commandsPending = false;

let simResult: ReturnType<typeof bootstrapSim> | null = null;
let lastPostMs: number | null = null;

function postSnapshot(): void {
  if (simResult === null) return;
  const snap = simResult.getSnapshot(tick);
  const t0 = performance.now();
  self.postMessage({
    type: "snapshot",
    snapshot: { ...snap, isHost: true, speed, paused },
    ...(lastPostMs !== null ? { postMs: lastPostMs } : {}),
  } satisfies WorkerOutbound);
  lastPostMs = performance.now() - t0;
}

const pump = createTickPump({
  hz: 20,
  getBatchSize: () => (paused ? 0 : speed),
  onTick: () => {
    if (simResult === null) return;
    simResult.scheduler.tick({ tick });
    tick++;
  },
  onFire: (ticksThisFire) => {
    if (ticksThisFire === 0) {
      if (commandsPending && simResult !== null) {
        commandsPending = false;
        simResult.applyCommands({ tick });
        postSnapshot();
      }
      return;
    }
    postSnapshot();
  },
});

self.onmessage = (event: MessageEvent<WorkerInbound>) => {
  const msg = event.data;
  switch (msg.type) {
    case "presence":
    case "emote":
      break;
    case "init": {
      const challenge = msg.mode === "challenge";
      simResult = bootstrapSim({
        seed: msg.seed,
        ticksPerDay: msg.ticksPerDay,
        ...(msg.worldWidth !== undefined ? { worldWidth: msg.worldWidth } : {}),
        ...(msg.worldHeight !== undefined ? { worldHeight: msg.worldHeight } : {}),
        chargeBuildCost: true,
        cozyThreats: !challenge,
        enableArmy: false,
        multiplayer: false,
        startingStock: { wood: 40 },
        seedTown: !challenge,
        deferThreatsUntilBuildings: challenge ? 0 : 6,
      });
      tick = 0;
      paused = false;
      speed = 1;

      const ready: WorkerOutbound = { type: "ready" };
      self.postMessage(ready);

      pump.start();
      break;
    }
    case "pause": {
      paused = true;
      postSnapshot();
      break;
    }
    case "resume": {
      paused = false;
      postSnapshot();
      break;
    }
    case "speed": {
      speed = msg.multiplier;
      postSnapshot();
      break;
    }
    case "command": {
      simResult?.commands.enqueue(msg.command);
      commandsPending = true;
      break;
    }

    case "request-save": {
      if (simResult === null) break;
      const save = simResult.serializeSave(tick);
      const out: WorkerOutbound = { type: "save-data", save };
      self.postMessage(out);
      break;
    }

    case "load-save": {
      let loaded: ReturnType<typeof loadFromSave>;
      try {
        loaded = loadFromSave(msg.save);
      } catch (err) {
        console.error("Citadel: the save could not be replayed", err);
        self.postMessage({ type: "load-failed" } satisfies WorkerOutbound);
        break;
      }
      const { town } = loaded.serializeSave(msg.save.currentTick);
      pump.stop();
      simResult = loaded;
      tick = msg.save.currentTick;
      paused = false;
      pump.start();
      postSnapshot();
      self.postMessage({ type: "loaded", town } satisfies WorkerOutbound);
      break;
    }
  }
};
