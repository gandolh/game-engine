import type { Sprite } from "@engine/core/render";

export interface StaticLayerGrid extends TileGridShape {
  looks: TileLook[];
  ground: string;
  tiles: string;
  sprites: { at: number; sprite: Sprite }[];
}

export interface TileGridShape {
  originX: number;
  originY: number;
  tileSize: number;
  tilesX: number;
  tilesY: number;
}

export interface TileLook {
  frame: string;
  atlasId: string;
  rotation: number;
  layer: number;
  alpha: number;
}

const SPRITE_FIELDS = 9;
const MAX_U16 = 0xffff;

function tileOf(s: Sprite, g: TileGridShape): number {
  if (Object.keys(s).length !== SPRITE_FIELDS || s.width !== g.tileSize || s.height !== g.tileSize) return -1;
  const half = g.tileSize / 2;
  const tx = (s.x - g.originX - half) / g.tileSize;
  const ty = (s.y - g.originY - half) / g.tileSize;
  if (!Number.isInteger(tx) || !Number.isInteger(ty) || tx < 0 || ty < 0 || tx >= g.tilesX || ty >= g.tilesY) return -1;
  if (g.originX + tx * g.tileSize + half !== s.x || g.originY + ty * g.tileSize + half !== s.y) return -1;
  return ty * g.tilesX + tx;
}

function u16ToBase64(values: Uint16Array): string {
  const bytes = new Uint8Array(values.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < values.length; i++) view.setUint16(i * 2, values[i] ?? 0, true);
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(binary);
}

function base64ToU16(text: string): Uint16Array {
  const binary = atob(text);
  if (binary.length % 2 !== 0) throw new Error("static layer: a base64 Uint16Array has an odd byte count");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const view = new DataView(bytes.buffer);
  const out = new Uint16Array(bytes.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = view.getUint16(i * 2, true);
  return out;
}

export function encodeStaticLayer(sprites: readonly Sprite[], shape: TileGridShape): StaticLayerGrid {
  const { tilesX, tilesY } = shape;
  if (tilesX > MAX_U16 + 1 || tilesY > MAX_U16 + 1) throw new Error("static layer: a grid side is over 65,536 tiles");
  const looks: TileLook[] = [];
  const lookIndex = new Map<string, number>();
  const lookOf = (s: Sprite): number => {
    const key = `${s.frame}\u0000${s.atlasId}\u0000${s.rotation}\u0000${s.layer}\u0000${s.alpha}`;
    let i = lookIndex.get(key);
    if (i === undefined) {
      i = looks.length;
      if (i >= MAX_U16) throw new Error("static layer: more than 65,535 tile looks");
      looks.push({ frame: s.frame, atlasId: s.atlasId, rotation: s.rotation, layer: s.layer, alpha: s.alpha });
      lookIndex.set(key, i);
    }
    return i;
  };

  const ground = new Uint16Array(tilesX * tilesY);
  const groundLayer = sprites[0]?.layer;
  let n = 0;
  for (let prev = -1; n < sprites.length; n++) {
    const s = sprites[n];
    if (s === undefined || s.layer !== groundLayer) break;
    const t = tileOf(s, shape);
    if (t <= prev) break;
    ground[t] = lookOf(s) + 1;
    prev = t;
  }

  const tiles: number[] = [];
  const loose: { at: number; sprite: Sprite }[] = [];
  for (let i = n; i < sprites.length; i++) {
    const s = sprites[i];
    if (s === undefined) continue;
    const t = tileOf(s, shape);
    if (t < 0) loose.push({ at: i - n, sprite: s });
    else tiles.push(t % tilesX, Math.floor(t / tilesX), lookOf(s));
  }

  return {
    ...shape,
    looks,
    ground: u16ToBase64(ground),
    tiles: u16ToBase64(Uint16Array.from(tiles)),
    sprites: loose,
  };
}

export function decodeStaticLayer(grid: StaticLayerGrid): Sprite[] {
  const { originX, originY, tileSize, tilesX, tilesY, looks } = grid;
  const half = tileSize / 2;
  const out: Sprite[] = [];
  const place = (tx: number, ty: number, lookId: number): void => {
    const look = looks[lookId];
    if (look === undefined)
      throw new Error(`static layer: tile (${tx}, ${ty}) names look ${lookId} of ${looks.length}`);
    out.push({
      x: originX + tx * tileSize + half,
      y: originY + ty * tileSize + half,
      width: tileSize,
      height: tileSize,
      frame: look.frame,
      atlasId: look.atlasId,
      rotation: look.rotation,
      layer: look.layer,
      alpha: look.alpha,
    });
  };

  const ground = base64ToU16(grid.ground);
  if (ground.length !== tilesX * tilesY) throw new Error("static layer: the ground is not one entry per tile");
  for (let t = 0; t < ground.length; t++) {
    const id = ground[t] ?? 0;
    if (id !== 0) place(t % tilesX, Math.floor(t / tilesX), id - 1);
  }

  const tiles = base64ToU16(grid.tiles);
  if (tiles.length % 3 !== 0) throw new Error("static layer: the tile list is not (tx, ty, look) triples");
  const count = tiles.length / 3 + grid.sprites.length;
  let next = 0;
  let k = 0;
  for (let i = 0; i < count; i++) {
    const loose = grid.sprites[k];
    if (loose !== undefined && loose.at === i) {
      out.push(loose.sprite);
      k++;
      continue;
    }
    const tx = tiles[next];
    const ty = tiles[next + 1];
    const lookId = tiles[next + 2];
    if (tx === undefined || ty === undefined || lookId === undefined) {
      throw new Error(`static layer: sprite ${i} after the ground is neither a tile nor a listed sprite`);
    }
    place(tx, ty, lookId);
    next += 3;
  }
  return out;
}
