import type {
  RenderSnapshot,
  WorkerInbound,
  WorkerOutbound,
  CitadelCommand,
  CitadelSave,
  CitadelTown,
} from "@citadel/sim-core/snapshot";

function defaultServerUrl(): string {
  if (typeof location === "undefined") return "ws://localhost:8788";
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${location.host}/sim`;
}

const MAX_QUEUED = 256;

export class CitadelServerClient {
  private readonly ws: WebSocket;
  private currentSnapshot: RenderSnapshot | null = null;
  private snapshotCallback: ((snap: RenderSnapshot) => void) | null = null;
  private saveCallback: ((save: CitadelSave) => void) | null = null;
  private disconnectCallback: ((reason: string) => void) | null = null;
  private readonly queued: WorkerInbound[] = [];
  private open = false;
  private closed = false;

  constructor(url: string = defaultServerUrl()) {
    this.ws = new WebSocket(url);
    this.ws.onopen = (): void => {
      this.open = true;
      for (const m of this.queued) this.ws.send(JSON.stringify(m));
      this.queued.length = 0;
    };
    this.ws.onerror = (): void => {
      if (!this.closed) this.disconnectCallback?.("connection error");
    };
    this.ws.onclose = (): void => {
      this.open = false;
      this.closed = true;
      this.disconnectCallback?.("disconnected");
    };
    this.ws.onmessage = (event: MessageEvent): void => {
      let msg: WorkerOutbound;
      try {
        msg = JSON.parse(event.data as string) as WorkerOutbound;
      } catch {
        return;
      }
      switch (msg.type) {
        case "snapshot":
          this.currentSnapshot = msg.snapshot;
          this.snapshotCallback?.(msg.snapshot);
          break;
        case "save-data":
          this.saveCallback?.(msg.save);
          this.saveCallback = null;
          break;
        case "ready":
        case "loaded":
        case "load-failed":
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
    _worldWidth?: number,
    _worldHeight?: number,
    _mode?: "cozy" | "challenge",
  ): void {
    this.send({ type: "init", seed, ticksPerDay });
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
    this.saveCallback = cb;
    this.send({ type: "request-save" });
  }

  loadSave(save: CitadelSave, onAnswer: (town: CitadelTown | null) => void): void {
    this.send({ type: "load-save", save });
    onAnswer(null);
  }

  onSnapshot(cb: (snap: RenderSnapshot) => void): void {
    this.snapshotCallback = cb;
  }

  onDisconnect(cb: (reason: string) => void): void {
    this.disconnectCallback = cb;
  }

  get snapshot(): RenderSnapshot | null {
    return this.currentSnapshot;
  }

  private send(msg: WorkerInbound): void {
    if (this.closed) return;
    if (this.open && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else {
      if (this.queued.length >= MAX_QUEUED) this.queued.shift();
      this.queued.push(msg);
    }
  }
}
