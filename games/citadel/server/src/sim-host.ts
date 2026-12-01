import { bootstrapSim, makePlayerState } from "@citadel/sim-core";
import type { CitadelSimResult } from "@citadel/sim-core/sim-bootstrap";
import type { WorkerInbound, WorkerOutbound, RenderSnapshot, RosterEntry } from "@citadel/sim-core/snapshot";
import { CitadelBot } from "./bot";

const MAX_SPEED_MULTIPLIER = 8;

const MAX_DRAG_TILES = 4096;

export type SendFn = (msg: WorkerOutbound) => void;

export interface Peer {
  readonly send: SendFn;
  readonly playerId: number;
}

export interface CitadelSimHostOptions {
  worldWidth?: number;
  worldHeight?: number;
  enforceTerritory?: boolean;
  realtime?: boolean;
  tickRateHz?: number;
  reapGraceMs?: number;
}

export class CitadelSimHost {
  private readonly opts: CitadelSimHostOptions;

  private sim: CitadelSimResult | null = null;
  private readonly peers = new Set<Peer>();
  private tick = 0;
  private paused = false;
  private speed = 1;
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private nextPlayerId = 0;
  private readonly bots: CitadelBot[] = [];
  private hostPeer: Peer | null = null;
  private readonly reapGraceMs: number;
  private reapTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(opts: CitadelSimHostOptions = {}) {
    this.opts = opts;

    this.reapGraceMs = opts.reapGraceMs ?? 10_000;
  }

  addBot(seed: number): void {
    const peer = this.attach(() => {});
    this.bots.push(new CitadelBot(this, peer, seed));
  }

  get peerCount(): number {
    return this.peers.size;
  }

  get isPaused(): boolean {
    return this.paused;
  }

  get speedMultiplier(): number {
    return this.speed;
  }

  get hostPlayerId(): number | null {
    return this.hostPeer?.playerId ?? null;
  }

  attach(send: SendFn): Peer {
    if (this.reapTimer !== null) {
      clearTimeout(this.reapTimer);
      this.reapTimer = null;
    }
    const playerId = this.nextPlayerId++;
    const peer: Peer = { send, playerId };
    this.peers.add(peer);
    if (this.hostPeer === null) this.hostPeer = peer;

    if (this.sim !== null) {
      this.ensurePlayer(playerId);
      this.sendSnapshotTo(peer);
      this.broadcastRoster();
    }
    send({ type: "ready" });
    return peer;
  }

  detach(peer: Peer): void {
    this.peers.delete(peer);
    this.prunePlayerState(peer.playerId);
    if (peer === this.hostPeer) {
      this.hostPeer = [...this.peers][0] ?? null;
      this.broadcastSnapshot();
    }
    if (this.peers.size === 0) this.armReap();
  }

  private armReap(): void {
    if (this.reapTimer !== null) return;
    this.reapTimer = setTimeout(() => {
      this.reapTimer = null;
      if (this.peers.size === 0) this.reset();
    }, this.reapGraceMs);
  }

  private reset(): void {
    this.stop();
    this.sim = null;
    this.tick = 0;
    this.hostPeer = null;
    this.paused = false;
    this.speed = 1;
    this.nextPlayerId = 0;
    this.bots.length = 0;
  }

  handleInbound(peer: Peer, msg: WorkerInbound): void {
    if (typeof msg !== "object" || msg === null || typeof (msg as { type?: unknown }).type !== "string") {
      return;
    }
    switch (msg.type) {
      case "init":
        if (this.sim === null) this.start(msg.seed, msg.ticksPerDay);
        else this.sendSnapshotTo(peer);
        return;
      case "command": {
        if (this.sim === null) return;
        const command = (msg as { command?: { type?: unknown } }).command;
        if (typeof command !== "object" || command === null || typeof command.type !== "string") {
          return;
        }
        if (msg.command.type === "setActivePlayer") return;
        if (command.type === "placeRoad" || command.type === "placeWall") {
          const tiles = (msg.command as { payload?: { tiles?: unknown } }).payload?.tiles;
          if (!Array.isArray(tiles) || tiles.length > MAX_DRAG_TILES) return;
        }
        this.sim.commands.enqueue({ type: "setActivePlayer", payload: { id: peer.playerId } });
        this.sim.commands.enqueue(msg.command);
        return;
      }
      case "pause":
        if (peer !== this.hostPeer) return;
        this.paused = true;
        this.broadcastSnapshot();
        return;
      case "resume":
        if (peer !== this.hostPeer) return;
        this.paused = false;
        this.broadcastSnapshot();
        return;
      case "speed":
        if (peer !== this.hostPeer) return;
        this.speed =
          Number.isFinite(msg.multiplier) && msg.multiplier >= 1
            ? Math.min(MAX_SPEED_MULTIPLIER, Math.floor(msg.multiplier))
            : 1;
        this.broadcastSnapshot();
        return;
      case "request-save":
        if (this.sim !== null) peer.send({ type: "save-data", save: this.sim.serializeSave(this.tick) });
        return;
      case "load-save":
        return;
      case "presence": {
        const relay: WorkerOutbound = {
          type: "presence",
          playerId: peer.playerId,
          cursorX: msg.cursorX,
          cursorY: msg.cursorY,
          tool: msg.tool,
        };
        for (const other of this.peers) if (other !== peer) other.send(relay);
        return;
      }
      case "emote": {
        const relay: WorkerOutbound = { type: "emote", playerId: peer.playerId, emote: msg.emote };
        for (const other of this.peers) other.send(relay);
        return;
      }
    }
  }

  private broadcastRoster(): void {
    if (this.sim === null) return;
    const present = new Set([...this.peers].map((p) => p.playerId));
    const players: RosterEntry[] = this.sim.state.players
      .filter((p) => present.has(p.id))
      .map((p) => ({ playerId: p.id, alive: !p.gameOver }));
    const msg: WorkerOutbound = { type: "roster", players };
    for (const peer of this.peers) peer.send(msg);
  }

  get simResult(): CitadelSimResult | null {
    return this.sim;
  }

  private prunePlayerState(playerId: number): void {
    if (this.sim === null) return;
    if (playerId === 0) return;
    for (const b of this.sim.getBuildings()) {
      if (b.ownerId === playerId) return;
    }
    for (const v of this.sim.villagerWorld.query("villager")) {
      if (v.villager?.ownerId === playerId) return;
    }
    const i = this.sim.state.players.findIndex((p) => p.id === playerId);
    if (i >= 0) this.sim.state.players.splice(i, 1);
  }

  private ensurePlayer(id: number): void {
    if (this.sim === null) return;
    if (this.sim.state.players.find((p) => p.id === id) === undefined) {
      this.sim.state.players.push(makePlayerState(id));
    }
  }

  private start(seed: number, ticksPerDay: number): void {
    this.sim = bootstrapSim({
      seed,
      ticksPerDay,
      enforceTerritory: this.opts.enforceTerritory ?? true,
      multiplayer: true,
      ...(this.opts.worldWidth !== undefined ? { worldWidth: this.opts.worldWidth } : {}),
      ...(this.opts.worldHeight !== undefined ? { worldHeight: this.opts.worldHeight } : {}),
    });
    for (const p of this.peers) this.ensurePlayer(p.playerId);

    this.broadcastSnapshot();

    if (this.opts.realtime) {
      const msPerTick = 1000 / (this.opts.tickRateHz ?? 20);
      this.intervalId = setInterval(() => {
        if (this.paused) return;
        for (let i = 0; i < this.speed; i++) this.step();
      }, msPerTick);
    }
  }

  step(): void {
    if (this.sim === null) return;
    try {
      for (const bot of this.bots) bot.update();
      this.sim.scheduler.tick({ tick: this.tick });
    } catch (err) {
      console.error(`[citadel-server] tick ${String(this.tick)} faulted; halting the room`, err);
      this.stop();
      return;
    }
    this.tick += 1;
    this.broadcastSnapshot();
    this.broadcastRoster();
  }

  stop(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  private snapshotFor(peer: Peer): RenderSnapshot {
    this.sim!.state.localId = peer.playerId;
    const snap = this.sim!.getSnapshot(this.tick);
    return { ...snap, isHost: peer === this.hostPeer, speed: this.speed, paused: this.paused };
  }

  private sendSnapshotTo(peer: Peer): void {
    if (this.sim === null) return;
    peer.send({ type: "snapshot", snapshot: this.snapshotFor(peer) });
  }

  private broadcastSnapshot(): void {
    for (const peer of this.peers) this.sendSnapshotTo(peer);
  }
}
