import { describe, it, expect } from "vitest";
import type { AddressInfo } from "node:net";
import { WebSocketServer, WebSocket } from "ws";
import { closeServer } from "./shutdown";

async function serverWithPage(): Promise<{ wss: WebSocketServer; page: WebSocket }> {
  const wss = new WebSocketServer({ port: 0 });
  await new Promise((resolve) => wss.once("listening", resolve));
  const page = new WebSocket(`ws://localhost:${String((wss.address() as AddressInfo).port)}`);
  await new Promise((resolve) => page.once("open", resolve));
  return { wss, page };
}

function msUntilClosed(wss: WebSocketServer): Promise<number> {
  const from = performance.now();
  return new Promise((resolve) => closeServer(wss, () => resolve(performance.now() - from)));
}

describe("closeServer", () => {
  it("hangs up on the page with 1001 and is done within a second", async () => {
    const { wss, page } = await serverWithPage();
    const code = new Promise<number>((resolve) => page.once("close", resolve));

    expect(await msUntilClosed(wss)).toBeLessThan(1000);
    expect(await code).toBe(1001);
  });

  it("is done within a second when the page never answers", async () => {
    const { wss, page } = await serverWithPage();
    page.pause();

    expect(await msUntilClosed(wss)).toBeLessThan(1000);
    page.terminate();
  });
});
