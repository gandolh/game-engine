import type { ChronicleEvent } from "@hollow/sim-core/observe";
import { HOLLOW_PAL } from "./render/hollow-palette";
import { getEvents, onEvents } from "./research-store";
import {
  formatChronicleEvent,
  chronicleEventActors,
  chronicleCategory,
  CHRONICLE_CATEGORIES,
  type ChronicleCategory,
} from "./chronicle-format";

export interface ChroniclePanelOptions {
  readonly ticksPerDay: number;
  onSelectAgent(agentId: number): void;
}

export interface ChroniclePanel {
  readonly el: HTMLElement;
  dispose(): void;
}

const CATEGORY_LABEL: Readonly<Record<ChronicleCategory, string>> = {
  births: "Births",
  deaths: "Deaths",
  pairings: "Pairings",
  community: "Community",
  cooperation: "Cooperation",
  antagonism: "Antagonism",
  famine: "Famine/Shock",
  other: "Other",
};

const CATEGORY_COLOR_ROLE: Readonly<Record<ChronicleCategory, keyof typeof HOLLOW_PAL>> = {
  births: "green",
  deaths: "red",
  pairings: "hotPink",
  community: "skyBlue",
  cooperation: "gold",
  antagonism: "orange",
  famine: "rust",
  other: "steel",
};

function el(tag: string, className: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

export function createChroniclePanel(opts: ChroniclePanelOptions): ChroniclePanel {
  const root = el("div", "hollow-chronicle-panel");
  root.style.background = HOLLOW_PAL.ink;
  root.style.color = HOLLOW_PAL.cream;
  root.style.borderRight = `2px solid ${HOLLOW_PAL.navy}`;

  const header = el("h2", "hollow-chronicle-title");
  header.textContent = "Chronicle";
  header.style.color = HOLLOW_PAL.gold;
  root.appendChild(header);

  const activeCategories = new Set<ChronicleCategory>(CHRONICLE_CATEGORIES);
  const filterBar = el("div", "hollow-chronicle-filters");
  const chipByCategory = new Map<ChronicleCategory, HTMLButtonElement>();

  function paintChip(category: ChronicleCategory): void {
    const chip = chipByCategory.get(category);
    if (!chip) return;
    const active = activeCategories.has(category);
    chip.style.color = active ? HOLLOW_PAL.ink : HOLLOW_PAL.steel;
    chip.style.background = active ? HOLLOW_PAL[CATEGORY_COLOR_ROLE[category]] : HOLLOW_PAL.navy;
    chip.setAttribute("aria-pressed", String(active));
  }

  for (const category of CHRONICLE_CATEGORIES) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "hollow-chronicle-chip";
    chip.textContent = CATEGORY_LABEL[category];
    chip.addEventListener("click", () => {
      if (activeCategories.has(category)) activeCategories.delete(category);
      else activeCategories.add(category);
      paintChip(category);
      refreshVisibility();
    });
    chipByCategory.set(category, chip);
    paintChip(category);
    filterBar.appendChild(chip);
  }
  root.appendChild(filterBar);

  const list = el("div", "hollow-chronicle-list");
  root.appendChild(list);

  const rows: { readonly el: HTMLElement; readonly category: ChronicleCategory }[] = [];

  function applyVisibility(rowEl: HTMLElement, category: ChronicleCategory): void {
    rowEl.style.display = activeCategories.has(category) ? "" : "none";
  }

  function refreshVisibility(): void {
    for (const r of rows) applyVisibility(r.el, r.category);
  }

  const MAX_ROWS = 300;

  function trimToCap(): void {
    while (rows.length > MAX_ROWS) {
      const oldest = rows.shift();
      if (oldest) list.removeChild(oldest.el);
    }
  }

  function isPinnedToBottom(): boolean {
    return list.scrollHeight - list.scrollTop - list.clientHeight < 24;
  }

  function appendEvent(ev: ChronicleEvent): void {
    const category = chronicleCategory(ev.ontology);
    const rowEl = el("div", "hollow-chronicle-row");
    const swatch = el("span", "hollow-chronicle-swatch");
    swatch.style.background = HOLLOW_PAL[CATEGORY_COLOR_ROLE[category]];
    const text = el("span", "hollow-chronicle-text");
    text.textContent = formatChronicleEvent(ev, { ticksPerDay: opts.ticksPerDay });
    rowEl.append(swatch, text);
    rowEl.style.color = HOLLOW_PAL.cream;
    const actors = chronicleEventActors(ev);
    const primary = actors[0];
    if (primary !== undefined) {
      rowEl.style.cursor = "pointer";
      rowEl.addEventListener("click", () => opts.onSelectAgent(primary));
    }
    rows.push({ el: rowEl, category });
    applyVisibility(rowEl, category);
    list.appendChild(rowEl);
  }

  function appendBatch(batch: Iterable<ChronicleEvent>): void {
    const wasPinned = isPinnedToBottom();
    for (const ev of batch) appendEvent(ev);
    trimToCap();
    if (wasPinned) list.scrollTop = list.scrollHeight;
  }

  appendBatch(getEvents());
  const unsubscribe = onEvents((delta) => appendBatch(delta));

  return {
    el: root,
    dispose(): void {
      unsubscribe();
    },
  };
}
