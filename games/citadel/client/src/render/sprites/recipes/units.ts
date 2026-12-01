import { Grid } from "./draw";
import type { PixelRecipe } from "../types";

const SIZE = 32;

function footShadow(g: Grid, cx: number, footY: number, rx: number): void {
  const ry = Math.max(1, Math.round(rx * 0.45));
  const ox = Math.max(1, Math.round(rx * 0.18));
  const oy = 1;
  for (let dy = -ry; dy <= ry; dy++) {
    for (let dx = -rx; dx <= rx; dx++) {
      const nx = dx - ox;
      const ny = dy - oy;
      const rr = (nx * nx) / (rx * rx) + (ny * ny) / (ry * ry);
      if (rr > 1) continue;
      const px = cx + dx;
      const py = footY + dy;
      if (rr > 0.78) {
        if ((px * 2 + py) % 3 !== 0) continue;
        g.set(px, py, "S");
      } else if (rr > 0.5) {
        if ((px + py) & 1) continue;
        g.set(px, py, "S");
      } else {
        g.set(px, py, "#");
      }
    }
  }
}

function drawVillager(g: Grid, swayX: number, stepL: number, stepR: number): void {
  const cx = 16;
  footShadow(g, cx, 30, 7);
  const hx = cx + swayX;
  g.fillRect(hx - 3, 4, 6, 6, "l");
  g.vLine(hx - 3, 4, 6, "v");
  g.vLine(hx, 4, 6, "s");
  g.vLine(hx + 1, 4, 6, "S");
  g.vLine(hx + 2, 4, 6, "#");
  g.set(hx - 2, 5, "t");
  g.set(hx - 1, 6, "t");
  g.set(hx + 1, 8, "w");
  g.set(hx - 1, 7, "#");
  g.set(hx + 1, 7, "#");
  g.fillRect(hx - 4, 11, 8, 10, "l");
  g.vLine(hx - 4, 11, 10, "v");
  g.vLine(hx - 3, 11, 10, "v");
  g.vLine(hx + 1, 11, 10, "s");
  g.vLine(hx + 2, 11, 10, "S");
  g.vLine(hx + 3, 11, 10, "#");
  g.hLine(hx - 4, 16, 8, "S");
  for (let y = 11; y < 21; y++) if ((hx - 2 + y) & 1) g.set(hx - 2, y, "v");
  g.fillRect(hx - 6, 12, 2, 7, "l");
  g.vLine(hx - 6, 12, 7, "v");
  g.fillRect(hx + 4, 12, 2, 7, "S");
  g.vLine(hx + 5, 12, 7, "#");
  g.fillRect(cx - 3 + stepL, 21, 2, 8, "l");
  g.vLine(cx - 3 + stepL, 21, 8, "v");
  g.fillRect(cx + 1 + stepR, 21, 2, 8, "S");
  g.vLine(cx + 2 + stepR, 21, 8, "#");
  g.hLine(cx - 4 + stepL, 29, 3, "#");
  g.hLine(cx + 1 + stepR, 29, 3, "#");
}

function drawRaider(g: Grid, swayX: number, stepL: number, stepR: number): void {
  const cx = 16;
  footShadow(g, cx, 30, 9);
  const hx = cx + swayX;
  g.fillRect(hx - 4, 4, 8, 6, "l");
  g.vLine(hx - 4, 4, 6, "v");
  g.vLine(hx + 1, 4, 6, "s");
  g.vLine(hx + 2, 4, 6, "S");
  g.vLine(hx + 3, 4, 6, "#");
  g.set(hx - 6, 2, "l");
  g.set(hx - 5, 3, "l");
  g.set(hx + 5, 2, "l");
  g.set(hx + 4, 3, "l");
  g.hLine(hx - 3, 8, 6, "#");
  g.set(hx - 2, 6, "t");
  g.fillRect(hx - 6, 11, 12, 10, "l");
  g.vLine(hx - 6, 11, 10, "v");
  g.vLine(hx - 5, 11, 10, "v");
  g.vLine(hx + 3, 11, 10, "s");
  g.vLine(hx + 4, 11, 10, "S");
  g.vLine(hx + 5, 11, 10, "#");
  g.hLine(hx - 6, 17, 12, "#");
  for (let y = 11; y < 21; y++) if ((hx - 3 + y) & 1) g.set(hx - 3, y, "v");
  g.fillRect(cx - 4 + stepL, 21, 3, 8, "l");
  g.vLine(cx - 4 + stepL, 21, 8, "v");
  g.fillRect(cx + 1 + stepR, 21, 3, 8, "S");
  g.vLine(cx + 3 + stepR, 21, 8, "#");
  g.hLine(cx - 5 + stepL, 29, 4, "#");
  g.hLine(cx + 1 + stepR, 29, 4, "#");
  g.vLine(hx + 8, 6, 16, "#");
  g.fillRect(hx + 6, 6, 4, 5, "l");
  g.set(hx + 6, 6, "v");
}

function drawRoleAccessory(g: Grid, role: string, swayX: number): void {
  const hx = 16 + swayX;
  switch (role) {
    case "farmer": {
      g.hLine(hx - 5, 4, 10, "O");
      g.hLine(hx - 4, 3, 8, "y");
      g.set(hx - 5, 4, "w");
      g.set(hx + 4, 4, "w");
      g.vLine(hx + 7, 10, 14, "w");
      g.hLine(hx + 6, 10, 3, "s");
      break;
    }
    case "woodcutter":
    case "sawyer": {
      g.vLine(hx + 7, 6, 16, "w");
      g.fillRect(hx + 5, 5, 3, 4, "l");
      g.set(hx + 5, 5, "v");
      break;
    }
    case "smith": {
      for (let y = 13; y < 21; y++) g.hLine(hx - 3, y, 6, "%");
      g.vLine(hx + 7, 4, 10, "w");
      g.fillRect(hx + 6, 3, 3, 3, "s");
      break;
    }
    case "priest":
    case "healer": {
      g.set(hx - 1, 2, "v");
      g.set(hx, 2, "v");
      g.hLine(hx - 2, 3, 5, "l");
      g.hLine(hx - 5, 27, 11, "v");
      g.hLine(hx - 4, 28, 9, "l");
      break;
    }
    case "watchman":
    case "soldier": {
      g.vLine(hx + 7, 2, 22, "w");
      g.set(hx + 7, 2, "l");
      g.set(hx + 7, 3, "s");
      g.set(hx - 1, 2, "e");
      g.set(hx, 2, "e");
      break;
    }
    case "trader": {
      g.fillRect(hx - 8, 12, 4, 7, "w");
      g.hLine(hx - 8, 12, 4, "t");
      g.set(hx - 4, 13, "%");
      g.set(hx + 2, 12, "%");
      break;
    }
    default:
      break;
  }
}

interface UnitPose {
  swayX: number;
  stepL: number;
  stepR: number;
}
const UNIT_POSES: readonly UnitPose[] = [
  { swayX: 0, stepL: 0, stepR: 0 },
  { swayX: 1, stepL: 1, stepR: 0 },
  { swayX: -1, stepL: 0, stepR: 1 },
];

export const UNIT_FRAME_COUNT = UNIT_POSES.length;

export const FRAME_VILLAGER = "vil/person";
export const FRAME_RAIDER = "raider";
export const FRAME_PEDESTRIAN = "vil/pedestrian";

export function villagerFrameName(i: number): string {
  return i === 0 ? FRAME_VILLAGER : `${FRAME_VILLAGER}@${i}`;
}
export function raiderFrameName(i: number): string {
  return i === 0 ? FRAME_RAIDER : `${FRAME_RAIDER}@${i}`;
}

export const ROLE_ACCESSORY_JOBS: readonly string[] = [
  "farmer",
  "woodcutter",
  "sawyer",
  "smith",
  "priest",
  "healer",
  "watchman",
  "soldier",
  "trader",
];

export function villagerRoleFrameName(role: string, i: number): string {
  const base = `vil/${role}`;
  return i === 0 ? base : `${base}@${i}`;
}

export function villagerNameForJob(job: string): (i: number) => string {
  if (ROLE_ACCESSORY_JOBS.includes(job)) return (i) => villagerRoleFrameName(job, i);
  return villagerFrameName;
}

function villagerFrames(): PixelRecipe[] {
  const plain = UNIT_POSES.map((p, i) => {
    const g = new Grid(SIZE, SIZE);
    drawVillager(g, p.swayX, p.stepL, p.stepR);
    return g.toRecipe(villagerFrameName(i));
  });
  const roleFrames = ROLE_ACCESSORY_JOBS.flatMap((role) =>
    UNIT_POSES.map((p, i) => {
      const g = new Grid(SIZE, SIZE);
      drawVillager(g, p.swayX, p.stepL, p.stepR);
      drawRoleAccessory(g, role, p.swayX);
      return g.toRecipe(villagerRoleFrameName(role, i));
    }),
  );
  return [...plain, ...roleFrames];
}

function raiderFrames(): PixelRecipe[] {
  return UNIT_POSES.map((p, i) => {
    const g = new Grid(SIZE, SIZE);
    drawRaider(g, p.swayX, p.stepL, p.stepR);
    return g.toRecipe(raiderFrameName(i));
  });
}

function pedestrian(): PixelRecipe {
  const g = new Grid(16, 16);
  const cx = 8;
  footShadow(g, cx, 15, 4);
  g.fillRect(cx - 2, 2, 4, 4, "k");
  g.set(cx - 2, 2, "t");
  g.vLine(cx + 1, 2, 4, "K");
  g.set(cx - 1, 4, "#");
  g.fillRect(cx - 3, 6, 6, 6, "v");
  g.vLine(cx - 3, 6, 6, "l");
  g.vLine(cx + 1, 6, 6, "s");
  g.vLine(cx + 2, 6, 6, "S");
  g.vLine(cx - 4, 7, 4, "v");
  g.set(cx - 4, 10, "k");
  g.vLine(cx + 3, 7, 4, "v");
  g.set(cx + 3, 10, "k");
  g.fillRect(cx - 2, 12, 2, 3, "S");
  g.fillRect(cx + 1, 12, 2, 3, "S");
  g.hLine(cx - 2, 14, 2, "#");
  g.hLine(cx + 1, 14, 2, "#");
  return g.toRecipe("vil/pedestrian");
}

export const UNIT_RECIPES: readonly PixelRecipe[] = [...villagerFrames(), ...raiderFrames(), pedestrian()];

export function unitFrameAt(clockMs: number, nameFor: (i: number) => string, periodMs = 900, phaseMs = 0): string {
  const t = clockMs + phaseMs;
  const phase = (((t % periodMs) + periodMs) % periodMs) / periodMs;
  const i = Math.floor(phase * UNIT_FRAME_COUNT) % UNIT_FRAME_COUNT;
  return nameFor(i);
}
