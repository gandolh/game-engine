import { CLOSE_TAKEN_OVER, RUN_GONE } from "@farm/sim-core/protocol";
import type { SimInbound, SimInitMsg, SimOutbound, SimRejectedMsg } from "@farm/sim-core/protocol";

/**
 * Where the page stands with its run.
 *
 * - `connecting`: the first socket opens, or its `init` has no answer yet. Next: live, lost, refused.
 * - `live`: the server let the page into the run. Only now does it send anything but an `init`. Next: lost, refused.
 * - `lost`: the socket is gone. The next one waits for its time, opens or joins. Next: live, gone, refused.
 * - `gone`: the server no longer has the run. The end.
 * - `refused`: the run didn't start, or another window has it. `reason` is what the player reads. The end.
 */
export type ConnectionState =
  { kind: "connecting" } | { kind: "live" } | { kind: "lost" } | { kind: "gone" } | { kind: "refused"; reason: string };

const RETRY_DELAYS_MS = [1000, 2000, 4000];
const RETRY_EVERY_MS = 5000;

export class RunConnection {
  private readonly url: string;
  private readonly onState: (state: ConnectionState) => void;
  private readonly onMessage: (msg: SimOutbound) => void;

  private state: ConnectionState = { kind: "connecting" };
  private ws: WebSocket | null = null;
  private init: SimInitMsg | null = null;
  private wasLive = false;
  private retries = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(url: string, onState: (state: ConnectionState) => void, onMessage: (msg: SimOutbound) => void) {
    this.url = url;
    this.onState = onState;
    this.onMessage = onMessage;
    this.open();
  }

  start(init: SimInitMsg): void {
    this.init = init;
    this.join(this.retries > 0);
  }

  send(msg: SimInbound): void {
    if (this.state.kind === "live") this.ws?.send(JSON.stringify(msg));
  }

  close(): void {
    clearTimeout(this.retryTimer);
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }

  // A browser can still fire events of a socket the page has given up, so each handler asks whose they are.
  private open(): void {
    const ws = new WebSocket(this.url);
    this.ws = ws;
    ws.onopen = () => {
      if (ws === this.ws) this.join(this.retries > 0);
    };
    ws.onmessage = (event: MessageEvent) => {
      if (ws === this.ws) this.receive(event.data as string);
    };
    ws.onclose = (event: CloseEvent) => {
      if (ws === this.ws) this.drop(event.code);
    };
    ws.onerror = () => {
      if (ws === this.ws) this.drop();
    };
  }

  private join(resume: boolean): void {
    if (this.init === null || this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify(resume ? { ...this.init, resume } : this.init));
  }

  private drop(code?: number): void {
    if (code === CLOSE_TAKEN_OVER) {
      this.end({ kind: "refused", reason: "This run goes on in another window." });
      return;
    }
    this.ws = null;
    this.retryTimer = setTimeout(() => this.open(), RETRY_DELAYS_MS[this.retries] ?? RETRY_EVERY_MS);
    this.retries += 1;
    this.enter({ kind: "lost" });
  }

  private receive(data: string): void {
    let msg: SimOutbound;
    try {
      msg = JSON.parse(data) as SimOutbound;
    } catch {
      return;
    }
    if (msg.type === "rejected" && msg.forType === "init") {
      this.refused(msg);
      return;
    }
    if (msg.type === "fault" && msg.tick < 0) {
      this.end({ kind: "refused", reason: `The run didn't start: ${msg.message}` });
      return;
    }
    if (msg.type === "attach") {
      this.wasLive = true;
      this.retries = 0;
      this.enter({ kind: "live" });
    }
    this.onMessage(msg);
  }

  private refused(msg: SimRejectedMsg): void {
    if (msg.code !== RUN_GONE) this.end({ kind: "refused", reason: `The run didn't start: ${msg.message}` });
    else if (this.wasLive) this.end({ kind: "gone" });
    else this.join(false);
  }

  private end(state: ConnectionState): void {
    this.close();
    this.enter(state);
  }

  private enter(state: ConnectionState): void {
    this.state = state;
    this.onState(state);
  }
}
