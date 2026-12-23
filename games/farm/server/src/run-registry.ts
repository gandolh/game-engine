import { CLOSE_TAKEN_OVER, RUN_GONE } from "@farm/sim-core/protocol";
import type {
  SimInbound,
  SimOutbound,
  SimInitMsg,
  SimStaticLayerMsg,
  SimSnapshotMsg,
  SimFaultMsg,
} from "@farm/sim-core/protocol";
import type { SnapshotWealthSeries } from "@farm/sim-core/snapshot";
import type { SimHost, SendFn } from "./sim-host";

export interface ClientSocket {
  readonly readyState: number;
  readonly OPEN: number;
  bufferedAmount: number;
  send(data: string): void;
  close(code: number, reason: string): void;
}

interface Run {
  host: SimHost;
  sockets: Set<ClientSocket>;
  owner: ClientSocket | null;
  lastStatic: SimStaticLayerMsg | null;
  lastSnapshot: SimSnapshotMsg | null;
  lastWealthSeries: SnapshotWealthSeries[] | null;
  lastFault: SimFaultMsg | null;
  reapTimer: ReturnType<typeof setTimeout> | null;
}

export interface RunRegistryOptions {
  reapGraceMs?: number;

  maxRuns?: number;
}

export interface RunRefusal {
  code: "run-limit" | typeof RUN_GONE;
  message: string;
}

export type MakeHostFn = (send: SendFn, init: SimInitMsg) => SimHost;

export class RunRegistry {
  private readonly makeHost: MakeHostFn;
  private readonly reapGraceMs: number;
  private readonly maxRuns: number;
  private readonly runs = new Map<string, Run>();

  constructor(makeHost: MakeHostFn, opts: RunRegistryOptions = {}) {
    this.makeHost = makeHost;
    this.reapGraceMs = opts.reapGraceMs ?? 120_000;
    this.maxRuns = opts.maxRuns ?? 32;
  }

  runKeyFor(init: SimInitMsg): string {
    const base = `${init.seed}:${init.ticksPerDay}:${init.maxDays}`;
    return init.clientId !== undefined ? `${base}:${init.clientId}` : base;
  }

  attachInit(socket: ClientSocket, init: SimInitMsg): RunRefusal | null {
    const key = this.runKeyFor(init);
    if (init.resume === true) return this.resume(socket, key);

    this.detach(socket, { immediate: true });

    const existing = this.runs.get(key);

    if (existing === undefined) {
      if (this.runs.size >= this.maxRuns) {
        return {
          code: "run-limit",
          message: `the server is at its limit of ${String(this.maxRuns)} concurrent runs`,
        };
      }

      const run: Run = {
        host: null as unknown as SimHost,
        sockets: new Set(),
        owner: socket,
        lastStatic: null,
        lastSnapshot: null,
        lastWealthSeries: null,
        lastFault: null,
        reapTimer: null,
      };

      const fanOut = this.makeFanOut(run);
      run.host = this.makeHost(fanOut, init);
      this.runs.set(key, run);

      run.sockets.add(socket);

      run.host.handleInbound(init);

      this.sendDirect(socket, { type: "attach", owner: true });
      return null;
    }

    if (existing.owner === null || !existing.sockets.has(existing.owner)) {
      existing.owner = socket;
    }
    this.join(existing, socket);
    return null;
  }

  /** TCP can hold the page's old socket open for minutes after the page has lost it, so the old owner is hung up on. */
  private resume(socket: ClientSocket, key: string): RunRefusal | null {
    const run = this.runs.get(key);
    if (run === undefined) return { code: RUN_GONE, message: "the server no longer has this run" };

    if (!run.sockets.has(socket)) this.detach(socket, { immediate: true });
    const old = run.owner;
    run.owner = socket;
    if (old !== null && old !== socket) {
      run.sockets.delete(old);
      old.close(CLOSE_TAKEN_OVER, "taken over");
    }
    this.join(run, socket);
    return null;
  }

  private join(run: Run, socket: ClientSocket): void {
    if (run.reapTimer !== null) {
      clearTimeout(run.reapTimer);
      run.reapTimer = null;
    }

    run.sockets.add(socket);

    this.sendDirect(socket, { type: "attach", owner: socket === run.owner });

    if (run.lastStatic !== null) this.sendDirect(socket, run.lastStatic);
    if (run.lastSnapshot !== null) {
      const { snapshot } = run.lastSnapshot;
      const wealthSeries = run.lastWealthSeries ?? snapshot.wealthSeries;
      this.sendDirect(socket, { type: "snapshot", snapshot: { ...snapshot, wealthSeries } });
    }
    if (run.lastFault !== null) this.sendDirect(socket, run.lastFault);
  }

  handleControl(socket: ClientSocket, msg: SimInbound): RunRefusal | null {
    if (msg.type === "init") {
      return this.attachInit(socket, msg);
    }

    for (const run of this.runs.values()) {
      if (run.sockets.has(socket)) {
        if (socket === run.owner) {
          run.host.handleInbound(msg);
        }

        return null;
      }
    }
    return null;
  }

  detach(socket: ClientSocket, opts: { immediate?: boolean } = {}): void {
    for (const [key, run] of this.runs.entries()) {
      if (!run.sockets.has(socket)) continue;

      run.sockets.delete(socket);

      if (run.owner === socket) {
        run.owner = null;
        const next = run.sockets.values().next();
        if (!next.done) {
          run.owner = next.value;
          this.sendDirect(run.owner, { type: "attach", owner: true });
        }
      }

      if (run.sockets.size === 0) {
        if (opts.immediate === true) {
          if (run.reapTimer !== null) clearTimeout(run.reapTimer);
          run.host.stop();
          this.runs.delete(key);
          return;
        }

        run.reapTimer = setTimeout(() => {
          if (run.sockets.size === 0) {
            run.host.stop();
            this.runs.delete(key);
          }
        }, this.reapGraceMs);
      }
      return;
    }
  }

  runCount(): number {
    return this.runs.size;
  }

  getRun(key: string): Run | undefined {
    return this.runs.get(key);
  }

  private makeFanOut(run: Run): SendFn {
    const MAX_BUFFERED = 1_000_000;
    return (msg: SimOutbound): void => {
      if (msg.type === "static-layer") {
        run.lastStatic = msg;
      } else if (msg.type === "snapshot") {
        run.lastSnapshot = msg;
        if (msg.snapshot.wealthSeries !== null) {
          run.lastWealthSeries = msg.snapshot.wealthSeries;
        }
      } else if (msg.type === "fault") {
        run.lastFault = msg;
      }

      const payload = JSON.stringify(msg);
      for (const socket of run.sockets) {
        if (socket.readyState !== socket.OPEN) continue;

        if (msg.type === "snapshot" && socket.bufferedAmount > MAX_BUFFERED) continue;
        socket.send(payload);
      }
    };
  }

  private sendDirect(socket: ClientSocket, msg: SimOutbound): void {
    if (socket.readyState !== socket.OPEN) return;
    socket.send(JSON.stringify(msg));
  }
}
