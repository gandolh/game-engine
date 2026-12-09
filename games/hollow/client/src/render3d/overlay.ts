import type { Mat4, Vec3 } from "@engine/core/render3d";
import { ICONS, ICON_SIZE, shadeIndexOf, type IconRecipe, type PaintedShade } from "@engine/ui/icon";
import { NEED_MIN, NEED_MAX } from "@hollow/sim-core/economy";
import { HOLLOW_PAL } from "../render/hollow-palette";
import { agentName } from "../agent-name";
import { projectToScreen } from "./screen-project";
import { glyphForAction, glyphForOccupation, OVERLAY_ICON_NAMES } from "./glyphs";

export interface DepletedNeed {
  readonly kind: string;
  readonly fraction: number;
}

export function mostDepletedNeed(needs: Readonly<Record<string, number>>): DepletedNeed | null {
  let worst: DepletedNeed | null = null;
  for (const [kind, value] of Object.entries(needs)) {
    const fraction = (value - NEED_MIN) / (NEED_MAX - NEED_MIN);
    if (worst === null || fraction < worst.fraction) worst = { kind, fraction };
  }
  return worst;
}

const LOW_THRESHOLD = 0.3;
const HEALTHY_THRESHOLD = 0.6;

export function needBarColorRole(fraction: number, starving: boolean): keyof typeof HOLLOW_PAL {
  if (starving) return "red";
  if (fraction <= LOW_THRESHOLD) return "orange";
  if (fraction <= HEALTHY_THRESHOLD) return "gold";
  return "green";
}

export function occupationColorRole(occupation: string): keyof typeof HOLLOW_PAL {
  switch (occupation) {
    case "food-gatherer":
      return "green";
    case "material-gatherer":
      return "slate";
    case "crafter":
      return "orange";
    case "teacher":
      return "cyan";
    case "caretaker":
      return "salmon";
    case "grave-digger":
      return "woodDark";
    case "medic":
      return "crimson";
    default:
      return "steel";
  }
}

export interface OverlayAgentInput {
  readonly id: number;
  readonly headWorld: Vec3;
  readonly action: string;
  readonly needs: Readonly<Record<string, number>>;
  readonly starving: boolean;
  readonly occupation: string;
}

export interface OverlayDrawOptions {
  readonly viewProj: Mat4;
  readonly width: number;
  readonly height: number;
  readonly showTags: boolean;
  readonly showJobs: boolean;
  readonly selectedAgentId: number | null;
  readonly icons: OverlayIcons | null;
}

export interface OverlayIcons {
  readonly sheet: CanvasImageSource;
  readonly frameX: ReadonlyMap<string, number>;
}

export interface OverlayCtx {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  font: string;
  textAlign: string;
  textBaseline: string;
  imageSmoothingEnabled: boolean;
  clearRect(x: number, y: number, w: number, h: number): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
  beginPath(): void;
  arc(x: number, y: number, radius: number, startAngle: number, endAngle: number): void;
  stroke(): void;
  drawImage(
    image: CanvasImageSource,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ): void;
}

const ICON_SHADES: Readonly<Record<PaintedShade, string>> = {
  1: HOLLOW_PAL.ink,
  2: HOLLOW_PAL.cream,
  3: HOLLOW_PAL.white,
};

function paintRecipe(ctx: CanvasRenderingContext2D, recipe: IconRecipe, x0: number): void {
  recipe.pixels.forEach((row, y) => {
    const shades = [...row].map((ch) => shadeIndexOf(recipe, ch));
    let start = 0;
    while (start < shades.length) {
      const shade = shades[start] ?? 0;
      let end = start + 1;
      while (end < shades.length && shades[end] === shade) end += 1;
      if (shade !== 0) {
        ctx.fillStyle = ICON_SHADES[shade];
        ctx.fillRect(x0 + start, y, end - start, 1);
      }
      start = end;
    }
  });
}

export function bakeOverlayIcons(sheet: HTMLCanvasElement): OverlayIcons | null {
  sheet.width = OVERLAY_ICON_NAMES.length * ICON_SIZE;
  sheet.height = ICON_SIZE;
  const ctx = sheet.getContext("2d");
  if (!ctx) return null;
  const frameX = new Map<string, number>();
  OVERLAY_ICON_NAMES.forEach((name, i) => {
    const recipe = ICONS[name];
    if (!recipe) throw new Error(`overlay icon "${name}" is not in @engine/ui's icon set`);
    paintRecipe(ctx, recipe, i * ICON_SIZE);
    frameX.set(name, i * ICON_SIZE);
  });
  return { sheet, frameX };
}

function drawOverlayIcon(ctx: OverlayCtx, icons: OverlayIcons | null, name: string, cx: number, cy: number): void {
  const sx = icons?.frameX.get(name);
  if (!icons || sx === undefined) return;
  const half = ICON_SIZE / 2;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    icons.sheet,
    sx,
    0,
    ICON_SIZE,
    ICON_SIZE,
    Math.round(cx - half),
    Math.round(cy - half),
    ICON_SIZE,
    ICON_SIZE,
  );
}

const TAG_NAME_FONT = "11px monospace";
const GLYPH_Y_OFFSET = 16;
const BAR_W = 28;
const BAR_H = 4;
const BAR_GAP_ABOVE_GLYPH = 8;
const NAME_GAP_ABOVE_BAR = 12;
const SELECTION_RING_RADIUS = 12;

const JOB_BADGE_SIZE = 13;
const JOB_BADGE_X_OFFSET = 15;
const JOB_BADGE_FONT = "10px monospace";

export function drawAgentOverlay(
  ctx: OverlayCtx,
  agents: readonly OverlayAgentInput[],
  opts: OverlayDrawOptions,
): void {
  ctx.clearRect(0, 0, opts.width, opts.height);
  ctx.textAlign = "center";

  for (const agent of agents) {
    const p = projectToScreen(agent.headWorld, opts.viewProj, opts.width, opts.height);
    if (!p.visible) continue;

    if (agent.id === opts.selectedAgentId) {
      ctx.strokeStyle = HOLLOW_PAL.gold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, SELECTION_RING_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
    }

    const icon = glyphForAction(agent.action);
    const glyphY = p.y - GLYPH_Y_OFFSET;
    if (icon) drawOverlayIcon(ctx, opts.icons, icon, p.x, glyphY - ICON_SIZE / 2);

    if (opts.showJobs) {
      const cue = glyphForOccupation(agent.occupation);
      if (cue) {
        const badgeCx = p.x + JOB_BADGE_X_OFFSET;
        const badgeCy = glyphY - GLYPH_Y_OFFSET / 2;
        ctx.fillStyle = HOLLOW_PAL[occupationColorRole(agent.occupation)];
        ctx.fillRect(badgeCx - JOB_BADGE_SIZE / 2, badgeCy - JOB_BADGE_SIZE / 2, JOB_BADGE_SIZE, JOB_BADGE_SIZE);
        if (cue.kind === "icon") {
          drawOverlayIcon(ctx, opts.icons, cue.icon, badgeCx, badgeCy);
        } else {
          ctx.font = JOB_BADGE_FONT;
          ctx.textBaseline = "middle";
          ctx.fillStyle = HOLLOW_PAL.ink;
          ctx.fillText(cue.letter, badgeCx, badgeCy);
        }
      }
    }

    if (!opts.showTags) continue;

    const worst = mostDepletedNeed(agent.needs);
    let barTopY = glyphY;
    if (worst) {
      const barY = glyphY - BAR_GAP_ABOVE_GLYPH;
      const barX = p.x - BAR_W / 2;
      ctx.fillStyle = HOLLOW_PAL.ink;
      ctx.fillRect(barX, barY, BAR_W, BAR_H);
      const fillW = BAR_W * Math.max(0, Math.min(1, worst.fraction));
      ctx.fillStyle = HOLLOW_PAL[needBarColorRole(worst.fraction, agent.starving)];
      ctx.fillRect(barX, barY, fillW, BAR_H);
      barTopY = barY;
    }

    ctx.font = TAG_NAME_FONT;
    ctx.textBaseline = "bottom";
    ctx.fillStyle = HOLLOW_PAL.white;
    ctx.fillText(agentName(agent.id), p.x, barTopY - NAME_GAP_ABOVE_BAR);
  }
}

export function createOverlayCanvas(container: HTMLElement): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.style.position = "absolute";
  canvas.style.inset = "0";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.pointerEvents = "none";
  container.appendChild(canvas);
  return canvas;
}

export function resizeOverlayCanvas(
  canvas: HTMLCanvasElement,
  cssWidth: number,
  cssHeight: number,
  dpr: number,
): boolean {
  const width = Math.max(1, Math.round(cssWidth * dpr));
  const height = Math.max(1, Math.round(cssHeight * dpr));
  if (canvas.width === width && canvas.height === height) return false;
  canvas.width = width;
  canvas.height = height;
  return true;
}
