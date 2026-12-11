import { WebSocketServer, type WebSocket } from "ws";
import type { WorkerInbound } from "@citadel/sim-core/snapshot";
import { CitadelSimHost } from "./sim-host";
import type { Peer } from "./peer";
import { readConfig } from "./config";

const config = readConfig();

const host = new CitadelSimHost({
  worldWidth: 256,
  worldHeight: 256,
  enforceTerritory: true,
  realtime: true,
  tickRateHz: 20,
});

process.on("unhandledRejection", (reason) => {
  console.error("[citadel-server] unhandled rejection:", reason);
});
process.on("uncaughtException", (err) => {
  console.error("[citadel-server] uncaught exception:", err);
});

const wss = new WebSocketServer({
  port: config.port,
  perMessageDeflate: { threshold: 1024 },
  maxPayload: 64 * 1024,
});
console.log(`[citadel-server] multi-writer sim room listening on ws://localhost:${config.port}`);

wss.on("connection", (ws: WebSocket) => {
  (ws as { _socket?: { setNoDelay(b: boolean): void } })._socket?.setNoDelay(true);
  const peer: Peer = host.attach((msg) => {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
  });
  ws.on("message", (data) => {
    let msg: WorkerInbound;
    try {
      msg = JSON.parse(data.toString()) as WorkerInbound;
    } catch {
      return;
    }
    if (typeof msg !== "object" || msg === null || typeof (msg as { type?: unknown }).type !== "string") {
      return;
    }
    try {
      host.handleInbound(peer, msg);
    } catch (err) {
      console.error("[citadel-server] handleInbound threw; dropping the frame", err);
    }
  });
  ws.on("close", () => host.detach(peer));
  ws.on("error", () => host.detach(peer));
});

const shutdown = (): void => {
  wss.close(() => process.exit(0));
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
