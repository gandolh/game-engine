import type { World } from "@engine/core";
import type { GameEntity, ItemRef } from "../components";
import type { SnapshotSprite } from "../snapshot";
import type { PlayerHotbar, PlayerInventory, ItemSlotState } from "../snapshot";
import { isFarmerMoving } from "../render-systems";
import { HOTBAR_SIZE, defaultItemSlots, resolveItem } from "../systems/player-control";
import { BUBBLE_SHOW_TICKS, DECORATION_LABELS, INTENTION_KIND_TO_GLYPH } from "./constants";
import { cropCue, farmerCue, UNTINTED_RGBA } from "./indicators";
import { TILE } from "@engine/core/render";

export class SnapshotSpriteState {
  readonly lastIntention = new Map<number, { kind: string; changedAtTick: number }>();
  readonly lastFacing = new Map<number, { facing: "down" | "up" | "side"; flipX: boolean }>();

  wealthRowsSent = -1;
}

function resolveFacing(
  state: SnapshotSpriteState,
  id: number,
  dx: number,
  dy: number,
): { facing: "down" | "up" | "side"; flipX: boolean } {
  if (dx === 0 && dy === 0) {
    return state.lastFacing.get(id) ?? { facing: "down", flipX: false };
  }
  let facing: "down" | "up" | "side";
  let flipX = false;
  if (Math.abs(dx) > Math.abs(dy)) {
    facing = "side";
    flipX = dx < 0;
  } else {
    facing = dy < 0 ? "up" : "down";
  }
  const result = { facing, flipX };
  state.lastFacing.set(id, result);
  return result;
}

function noteIntention(state: SnapshotSpriteState, id: number, kind: string, tick: number): number {
  const prev = state.lastIntention.get(id);
  if (prev?.kind === kind) return prev.changedAtTick;
  state.lastIntention.set(id, { kind, changedAtTick: tick });
  return tick;
}

export function observeFarmers(world: World<GameEntity>, tick: number, state: SnapshotSpriteState): void {
  for (const entity of world.query("farmer", "sprite", "transform")) {
    if (entity.player || entity.id === undefined) continue;
    const t = entity.transform;
    resolveFacing(state, entity.id, t.x - t.prevX, t.y - t.prevY);
    noteIntention(state, entity.id, entity.intentions?.queue[0]?.kind ?? "idle", tick);
  }
}

function deriveRegionLabel(name: string, currentRegion: string, isTraveling: boolean): string {
  if (isTraveling) return "traveling";
  if (currentRegion === "village") return "village";
  if (currentRegion === `farm-${name.toLowerCase()}`) return "home";
  return currentRegion;
}

export function buildSprites(
  world: World<GameEntity>,
  tick: number,
  day: number,
  state: SnapshotSpriteState = new SnapshotSpriteState(),
): SnapshotSprite[] {
  const sprites: SnapshotSprite[] = [];

  for (const plot of world.query("plot")) {
    if (plot.plot.state.kind !== "planted") continue;
    const px = plot.plot.tileX * TILE + TILE / 2;
    const py = plot.plot.tileY * TILE + TILE / 2;
    const { crop, daysGrowing, readyAtDay } = plot.plot.state;
    const stage = daysGrowing >= readyAtDay ? "mature" : daysGrowing > 0 ? "growing" : "seed";
    const cap = crop.charAt(0).toUpperCase() + crop.slice(1);
    const stageWord = stage === "mature" ? "ready to harvest" : stage === "growing" ? "growing" : "just sown";
    const watered = plot.plot.state.wateredToday ? "watered today" : "needs water";
    const cue = cropCue(plot.plot.state);
    sprites.push({
      id: null,
      x: px,
      y: py,
      rotation: 0,
      layer: 10,
      frame: `crop/${crop}/${stage}`,
      alpha: cue.alpha,
      tintRgba: cue.tintRgba,
      interpolate: false,
      action: null,
      label: `${cap} crop`,

      description: `${stageWord} · ${watered} · day ${daysGrowing.toFixed(1)}/${readyAtDay}${cue.suffix}`,
    });
  }

  for (const entity of world.query("sprite", "transform")) {
    const t = entity.transform;

    const rp = entity.farmer?.renderPos;
    const posX = rp ? rp.x : t.x;
    const posY = rp ? rp.y : t.y;
    const px = posX * TILE + TILE / 2;
    const py = posY * TILE + TILE / 2;
    const s = entity.sprite;
    const tint = s.tintRgba >>> 0;
    const isFarmer = entity.farmer !== undefined;
    const npc = entity.workNpc;

    if (isFarmer && entity.farmer?.aboard) {
      sprites.push({
        id: entity.id !== undefined ? -entity.id : null,
        x: px,
        y: py + TILE * 0.15,
        rotation: 0,
        layer: 49,
        frame: "structure/boat",
        alpha: 1,
        tintRgba: UNTINTED_RGBA,
        interpolate: isFarmer,
        action: null,
        label: null,
        description: null,
      });
    }

    let facing: "down" | "up" | "side" | null = null;
    let flipX = false;
    let frame = s.frame;
    let moving = false;
    if (npc) {
      facing = npc.facing;
      flipX = npc.flipX;
      frame = npc.poseFrame ?? s.frame;
    } else if (isFarmer) {
      if (entity.player) {
        const pf = entity.player.facing;
        if (pf === "left" || pf === "right") {
          facing = "side";
          flipX = pf === "left";
        } else {
          facing = pf;
        }
      } else {
        const f = resolveFacing(state, entity.id ?? -1, t.x - t.prevX, t.y - t.prevY);
        facing = f.facing;
        flipX = f.flipX;
      }

      moving = isFarmerMoving(entity);
    }
    const action = isFarmer ? (entity.intentions?.queue[0]?.kind ?? null) : null;

    let bubble: string | null = null;
    const isAiFarmer = isFarmer && !entity.player;
    if (isAiFarmer && entity.id !== undefined) {
      const currentKind = action ?? "idle";
      if (tick - noteIntention(state, entity.id, currentKind, tick) < BUBBLE_SHOW_TICKS) {
        bubble = INTENTION_KIND_TO_GLYPH[currentKind] ?? null;
      }
    }

    let healthFrac: number | undefined;
    if (isFarmer && entity.fsm?.current === "FIGHTING" && entity.health) {
      const { current, max } = entity.health;
      if (max > 0) {
        const frac = current / max;
        healthFrac = frac < 0 ? 0 : frac > 1 ? 1 : frac;
      }
    }

    let label: string | null = null;
    let description: string | null = null;
    const cue = isFarmer ? farmerCue(entity, day) : null;

    if (entity.farmer && cue) {
      label = entity.farmer.name;
      const kind = entity.personality?.kind ?? "farmer";
      const gold = entity.inventory?.gold ?? 0;
      const region = entity.farmer.currentRegion;
      const who = entity.player ? "You (player)" : `${kind} farmer`;
      const doing = action ? `, ${action}` : "";
      description = `${who} · ${gold}g · ${region}${doing}${cue.suffix}`;
    } else if (entity.blacksmith) {
      label = "Blacksmith";
      description = "Forges tool upgrades. Bring ore and gold to buy stone/iron tools.";
    } else if (entity.carpenter) {
      label = "Carpenter";
      description = "Builds wood kits and structures from logs.";
    } else if (entity.shopkeeper) {
      label = "Shopkeeper";
      description = "Buys your crops and sells the daily seed/tool slate.";
    } else if (entity.marketWall) {
      label = "Market";
      description = "The village market. Prices move with supply and demand.";
    } else if (entity.mill) {
      label = "Miller";
      description = "Grinds wheat into flour for a better sale price.";
    } else if (entity.well) {
      label = "Well";
      description = "Refill your watering can here without walking home.";
    } else if (entity.auctionPodium) {
      label = "Auction podium";
      description = "Where farmers gather to bid on the daily contract.";
    } else if (entity.noticeBoard) {
      label = "Notice board";
      description = entity.noticeBoard.bountyText ?? "Today's bounty is posted here.";
    } else if (entity.fishingSpot) {
      label = "Fishing spot";
      description = "Cast a fishing rod here (from the tile in front). Costs 1 AP and lands a minnow, bass, or salmon.";
    } else if (entity.fountain) {
      label = "Fountain";
      description = "Refill your watering can at your farm's fountain.";
    } else if (entity.home) {
      label = "Farmhouse";
      description = "Sleep here to end the day and bank your rest bonus.";
    } else if (entity.tileFeature) {
      if (entity.tileFeature.kind === "tree") {
        label = "Tree";
        description = "Chop with the axe (from the tile in front) for wood, and the odd seed.";
      } else if (entity.tileFeature.kind === "stone") {
        label = "Stone";
        description = "Mine with the pickaxe (from the tile in front) for stone.";
      } else {
        label = "Berry bush";
        description = "Click to forage it for a random seed. No tool needed.";
      }
    } else {
      const deco = DECORATION_LABELS[frame];
      if (deco) {
        label = deco.label;
        description = deco.description;
      }
    }
    sprites.push({
      id: entity.id ?? null,
      x: px,
      y: py,
      rotation: t.rotation,
      layer: s.layer,
      frame,

      alpha: cue ? cue.alpha : (tint & 0xff) / 255,
      tintRgba: cue ? cue.tintRgba : UNTINTED_RGBA,

      interpolate: isFarmer || npc !== undefined,
      action,
      moving,
      label,
      description,
      facing,
      flipX,
      bubble,

      ...(healthFrac !== undefined ? { healthFrac } : {}),
    });
  }

  return sprites;
}

function buildSlotState(
  ref: ItemRef | null,
  inv: NonNullable<GameEntity["inventory"]>,
  resources: GameEntity["resources"],
): ItemSlotState {
  if (ref === null) {
    return { ref: null, label: "", glyph: "", frame: "", text: "", available: false, actionable: false };
  }
  const r = resolveItem(ref, inv, resources);
  return {
    ref,
    label: r.label,
    glyph: r.glyph,
    frame: r.frame,
    text: r.text,
    available: r.available,
    actionable: r.actionable,
  };
}

export function buildPlayerInventory(world: World<GameEntity>): PlayerInventory | null {
  for (const e of world.query("player", "inventory")) {
    const inv = e.inventory;
    const layout = e.player?.itemSlots ?? defaultItemSlots();
    const slots = layout.map((ref) => buildSlotState(ref, inv, e.resources));
    return { slots, hotbarSize: HOTBAR_SIZE, selected: e.player?.selectedSlot ?? 0, gold: inv.gold };
  }
  return null;
}

export function buildPlayerHotbar(grid: PlayerInventory | null): PlayerHotbar | null {
  if (grid === null) return null;
  const slots = grid.slots.slice(0, grid.hotbarSize).map((s) => ({
    label: s.label,
    glyph: s.glyph,
    frame: s.frame,
    text: s.text,
    available: s.available,
  }));
  return { slots, selected: grid.selected };
}

export { deriveRegionLabel };
