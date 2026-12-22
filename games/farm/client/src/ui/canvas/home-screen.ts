import { EDG } from "@engine/core";
import { box, button, label, panel } from "@engine/ui";
import type { ContainerNode } from "@engine/ui";
import { DEFAULT_FARMER_SPECS } from "@farm/sim-core/sim-bootstrap";

export const DEFAULT_SEED = 0xc0ffee;

export function parseSeed(raw: string, fallback = DEFAULT_SEED): number {
  const s = raw.trim();
  if (s === "") return fallback;
  const n = /^0x[0-9a-fA-F]+$/.test(s) ? Number.parseInt(s, 16) : Number(s);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.floor(n);
}

export function formatSeed(seed: number): string {
  return `0x${(seed >>> 0).toString(16)}`;
}

export interface HomeScreenOptions {
  title?: string;
  subtitle?: string;
  controlsHint?: string;
  startLabel?: string;
  defaultSeed?: number;
}

export interface HomeScreenActions {
  onStart(seed: number): void;
  onRandomize?(seed: number): void;
}

export const SEED_INPUT_WIDTH = 140;
export const SEED_INPUT_HEIGHT = 30;

function styleSeedInput(el: HTMLInputElement): void {
  el.style.position = "absolute";
  el.style.boxSizing = "border-box";
  el.style.padding = "6px 10px";
  el.style.fontSize = "14px";
  el.style.fontFamily = "ui-monospace, monospace";
  el.style.color = EDG.cream;
  el.style.background = EDG.ink;
  el.style.border = `1px solid ${EDG.tan}`;
  el.style.borderRadius = "4px";
  el.style.width = `${SEED_INPUT_WIDTH}px`;
  el.style.height = `${SEED_INPUT_HEIGHT}px`;
  el.style.textAlign = "center";
  el.style.zIndex = "1000";
}

export interface HomeScreen {
  readonly root: ContainerNode;
  readonly seedInputEl: HTMLInputElement;
  readonly seedSlot: ContainerNode;
  getSeedValue(): number;
  setSeedText(text: string): void;
  refresh(): boolean;
  destroy(): void;
}

export function createHomeScreen(actions: HomeScreenActions, opts: HomeScreenOptions = {}): HomeScreen {
  const defaultSeed = opts.defaultSeed ?? DEFAULT_SEED;

  const titleLbl = label(opts.title ?? "Farm Valley", { color: EDG.cream, scale: 3 });
  const rivalCount = DEFAULT_FARMER_SPECS.filter((f) => f.player !== true).length;
  const subtitleLbl = label(
    opts.subtitle ??
      `Play as Pip and farm alongside ${rivalCount} BDI rivals. Plant, trade and outwit them across 100 days.`,
    { color: EDG.steel },
  );
  const controlsLbl = label(
    opts.controlsHint ?? "WASD or arrows to move, right click to use a tool, E for your bag, Space to find yourself.",
    {
      color: EDG.steel,
    },
  );

  const seedLabelLbl = label("Seed", { color: EDG.steel });

  const seedInputEl = document.createElement("input");
  seedInputEl.type = "text";
  seedInputEl.spellcheck = false;
  seedInputEl.value = formatSeed(defaultSeed);
  seedInputEl.setAttribute("aria-label", "Run seed");
  styleSeedInput(seedInputEl);
  document.body.appendChild(seedInputEl);

  function currentSeed(): number {
    return parseSeed(seedInputEl.value, defaultSeed);
  }

  seedInputEl.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      actions.onStart(currentSeed());
    }
  });

  const randomizeBtn = button("Randomize", {
    onActivate: () => {
      const fresh = Math.floor(Math.random() * 0x100000000) >>> 0;
      seedInputEl.value = formatSeed(fresh);
      actions.onRandomize?.(fresh);
    },
  });

  const seedSlot = box({ width: SEED_INPUT_WIDTH, height: SEED_INPUT_HEIGHT });
  const seedRow = box({ direction: "row", gap: 10, align: "center" }, [seedLabelLbl, seedSlot, randomizeBtn]);

  const startBtn = button(opts.startLabel ?? "Start", {
    onActivate: () => actions.onStart(currentSeed()),
  });

  const hintLbl = label("Press Enter or click Start", { color: EDG.steel });

  const column = box({ direction: "column", gap: 16, align: "center" }, [
    titleLbl,
    subtitleLbl,
    controlsLbl,
    seedRow,
    startBtn,
    hintLbl,
  ]);
  const root = panel({ direction: "column", align: "center", padding: 24 }, [column]);

  let firstRefresh = true;
  function refresh(): boolean {
    const result = firstRefresh;
    firstRefresh = false;
    return result;
  }

  function destroy(): void {
    seedInputEl.remove();
  }

  return {
    root,
    seedInputEl,
    seedSlot,
    getSeedValue: currentSeed,
    setSeedText: (text: string) => {
      seedInputEl.value = text;
    },
    refresh,
    destroy,
  };
}
