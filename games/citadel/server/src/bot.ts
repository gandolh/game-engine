import { createRng } from "@engine/core";
import type { Rng } from "@engine/core";
import { TerrainType } from "@citadel/sim-core/world/terrain";
import type { TerrainGrid } from "@citadel/sim-core/world/terrain";
import type { CitadelCommand, WorkerInbound } from "@citadel/sim-core/snapshot";
import type { CitadelSimResult } from "@citadel/sim-core/sim-bootstrap";
import type { Peer } from "./peer";

const BUILD_TYPES = ["house", "farm", "house", "woodcutter"] as const;

export interface BotHost {
  readonly simResult: CitadelSimResult | null;
  handleInbound(peer: Peer, msg: WorkerInbound): void;
}

export class CitadelBot {
  private readonly host: BotHost;
  private readonly peer: Peer;

  private readonly rng: Rng;
  private anchor: { x: number; y: number } | null = null;
  private placedAnchor = false;
  private updates = 0;

  constructor(host: BotHost, peer: Peer, seed: number) {
    this.host = host;
    this.peer = peer;

    this.rng = createRng(seed).fork(`citadel-bot-${peer.playerId}`);
  }

  update(): void {
    const sim = this.host.simResult;
    if (sim === null) return;
    this.updates += 1;

    if (!this.placedAnchor) {
      const { width, height } = sim.state;
      const id = this.peer.playerId;
      const cols = Math.max(2, Math.ceil(Math.sqrt(id + 1)));
      const cx = id % cols;
      const cy = Math.floor(id / cols);
      const rows = Math.max(2, cy + 1);
      const qx = Math.floor((width * (cx + 0.5)) / cols);
      const qy = Math.floor((height * (cy + 0.5)) / rows);
      const spot = this.findGrass(sim.terrain, 3, 3, qx, qy);
      this.anchor = { x: spot.x, y: spot.y };
      this.submit({ type: "placeBuilding", payload: { buildingType: "town-hall", x: spot.x, y: spot.y } });
      this.placedAnchor = true;
      return;
    }

    if (this.anchor !== null && this.rng.nextFloat() < 0.25) {
      const t = BUILD_TYPES[this.rng.int(0, BUILD_TYPES.length)] ?? BUILD_TYPES[0];
      const dx = this.rng.int(-4, 5);
      const dy = this.rng.int(-4, 5);
      const x = this.anchor.x + dx;
      const y = this.anchor.y + dy;
      this.submit({ type: "placeBuilding", payload: { buildingType: t, x, y } });
    }
  }

  private submit(command: CitadelCommand): void {
    this.host.handleInbound(this.peer, { type: "command", command });
  }

  private findGrass(t: TerrainGrid, w: number, h: number, sx: number, sy: number): { x: number; y: number } {
    for (let r = 0; r < 40; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const x = sx + dx;
          const y = sy + dy;
          if (x < 0 || y < 0 || x + w > t.width || y + h > t.height) continue;
          let ok = true;
          for (let yy = 0; yy < h && ok; yy++)
            for (let xx = 0; xx < w; xx++)
              if (t.cells[(y + yy) * t.width + (x + xx)] !== TerrainType.Grass) {
                ok = false;
                break;
              }
          if (ok) return { x, y };
        }
      }
    }
    return { x: sx, y: sy };
  }
}
