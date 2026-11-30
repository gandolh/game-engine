import { afterEach, describe, expect, it, vi } from "vitest";
import type { Sprite } from "@engine/core/render";
import { encodeStaticLayer } from "@farm/sim-core/protocol";
import type { SimStaticLayerMsg } from "@farm/sim-core/protocol";
import { SimClient } from "./client";

// Corpus brief 34: the static layer arrives as a tile grid, and the client hands the bake the sprite list it was
// packed from.

function makeClient(): { client: SimClient; deliver: (data: unknown) => void } {
  const ws = {
    onopen: null as (() => void) | null,
    onmessage: null as ((event: MessageEvent) => void) | null,
    onclose: null,
    onerror: null,
    readyState: WebSocket.OPEN,
    close() {},
    send() {},
  };
  vi.stubGlobal("WebSocket", function () {
    return ws;
  });
  const client = new SimClient("ws://test-stub");
  ws.onopen?.();
  return {
    client,
    deliver: (data) => ws.onmessage?.(new MessageEvent("message", { data: JSON.stringify(data) })),
  };
}

const tile = (tx: number, ty: number, frame: string, layer: number, rotation = 0): Sprite => ({
  x: tx * 16 + 8,
  y: ty * 16 + 8,
  width: 16,
  height: 16,
  frame,
  atlasId: "terrain",
  rotation,
  layer,
  alpha: 1,
});

describe("SimClient — the static layer", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("decodes the tile grid to the sprites the server packed, in their order", () => {
    const sprites = [
      tile(0, 0, "tile/grass-spring", 0),
      tile(3, 1, "tile/sand", 0),
      tile(2, 2, "tile/shore", 1, Math.PI),
      tile(0, 0, "tile/dirt", 2),
    ];
    const msg: SimStaticLayerMsg = {
      type: "static-layer",
      grid: encodeStaticLayer(sprites, { originX: 0, originY: 0, tileSize: 16, tilesX: 4, tilesY: 3 }),
      worldWidthPx: 64,
      worldHeightPx: 48,
      season: "spring",
    };
    const { client, deliver } = makeClient();
    const received = vi.fn();
    client.onStaticLayer(received);

    deliver(msg);

    expect(received).toHaveBeenCalledTimes(1);
    expect(received).toHaveBeenCalledWith({ sprites, worldWidthPx: 64, worldHeightPx: 48 });
    client.terminate();
  });
});
