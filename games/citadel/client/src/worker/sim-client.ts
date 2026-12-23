import type {
  RenderSnapshot,
  WorkerInbound,
  WorkerOutbound,
  CitadelCommand,
  CitadelSave,
  CitadelTown,
} from "@citadel/sim-core/snapshot";
import type { Profiler } from "@engine/core";

export class CitadelSimClient {
  private readonly worker: Worker;
  private currentSnapshot: RenderSnapshot | null = null;
  private snapshotCallback: ((snap: RenderSnapshot) => void) | null = null;
  /** The worker answers in the order it was asked. */
  private readonly saveCallbacks: ((save: CitadelSave) => void)[] = [];
  private loadCallback: ((town: CitadelTown | null) => void) | null = null;
  private timers: Profiler | null = null;

  constructor() {
    this.worker = new Worker(new URL("./sim-worker.ts", import.meta.url), {
      type: "module",
    });

    this.worker.onmessage = (event: MessageEvent<WorkerOutbound>) => {
      const t0 = performance.now();
      const msg = event.data;
      const t1 = performance.now();
      switch (msg.type) {
        case "snapshot":
          this.currentSnapshot = msg.snapshot;
          this.snapshotCallback?.(msg.snapshot);
          if (this.timers !== null) {
            this.timers.add("snapshot.read", t1 - t0);
            this.timers.add("snapshot.apply", performance.now() - t1);
            if (msg.postMs !== undefined) this.timers.add("snapshot.post", msg.postMs);
          }
          break;
        case "save-data":
          this.saveCallbacks.shift()?.(msg.save);
          break;
        case "loaded":
        case "load-failed":
          this.loadCallback?.(msg.type === "loaded" ? msg.town : null);
          this.loadCallback = null;
          break;
        case "ready":
        case "roster":
        case "presence":
        case "emote":
          break;
      }
    };
  }

  init(
    seed: number,
    ticksPerDay: number,
    worldWidth?: number,
    worldHeight?: number,
    mode?: "cozy" | "challenge",
  ): void {
    this.send({
      type: "init",
      seed,
      ticksPerDay,
      ...(worldWidth !== undefined ? { worldWidth } : {}),
      ...(worldHeight !== undefined ? { worldHeight } : {}),
      ...(mode !== undefined ? { mode } : {}),
    });
  }

  pause(): void {
    this.send({ type: "pause" });
  }

  resume(): void {
    this.send({ type: "resume" });
  }

  setSpeed(multiplier: number): void {
    this.send({ type: "speed", multiplier });
  }

  sendCommand(command: CitadelCommand): void {
    this.send({ type: "command", command });
  }

  requestSave(cb: (save: CitadelSave) => void): void {
    this.saveCallbacks.push(cb);
    this.send({ type: "request-save" });
  }

  loadSave(save: CitadelSave, onAnswer: (town: CitadelTown | null) => void): void {
    this.loadCallback = onAnswer;
    this.send({ type: "load-save", save });
  }

  setTimers(timers: Profiler): void {
    this.timers = timers;
  }

  onSnapshot(cb: (snap: RenderSnapshot) => void): void {
    this.snapshotCallback = cb;
  }

  get snapshot(): RenderSnapshot | null {
    return this.currentSnapshot;
  }

  private send(msg: WorkerInbound): void {
    this.worker.postMessage(msg);
  }
}
