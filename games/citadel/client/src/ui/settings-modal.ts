import { CITADEL_PAL as EDG } from "../render/citadel-palette";
import { panel, box, label, button, slider, checkbox } from "@engine/ui";
import type { ContainerNode, LabelNode, ButtonNode, SliderNode, CheckboxNode } from "@engine/ui";

export function matchesSearch(query: string, label: string, keywords: string): boolean {
  const q = query.trim().toLowerCase();
  if (q === "") return true;
  const haystack = `${label} ${keywords}`.toLowerCase();
  return haystack.includes(q);
}

export type TabNavKey = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" | "Home" | "End";

export function nextTabIndex(current: number, key: TabNavKey, count: number): number {
  if (count <= 0) return current;
  switch (key) {
    case "ArrowLeft":
    case "ArrowUp":
      return (current - 1 + count) % count;
    case "ArrowRight":
    case "ArrowDown":
      return (current + 1) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
  }
}

export interface ToggleSpec {
  readonly id: string;
  readonly label: string;
  readonly keywords: string;
  readonly get: () => boolean;
  readonly set: (v: boolean) => void;
}

export interface SettingsModalConfig {
  readonly toggles: readonly ToggleSpec[];
  readonly setSpeed: (n: number) => void;
  readonly getZoom: () => number;
  readonly setZoom: (z: number) => void;
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly audioMuted: { readonly get: () => boolean; readonly set: (v: boolean) => void };
}

interface TabDef {
  readonly id: string;
  readonly label: string;
}

const TABS: readonly TabDef[] = [
  { id: "display", label: "Display" },
  { id: "atmosphere", label: "Atmosphere" },
  { id: "speed", label: "Simulation" },
];

const ZOOM_SLIDER_WIDTH = 160;

function zoomLabelText(z: number): string {
  return `${z.toFixed(1)}x`;
}

export class SettingsModal {
  private readonly cfg: SettingsModalConfig;

  readonly root: ContainerNode;

  private readonly tabButtons: ButtonNode[] = [];
  private readonly tabPanels: ContainerNode[] = [];
  private readonly toggleBoxes = new Map<string, CheckboxNode>();
  private readonly zoomSlider: SliderNode;
  private readonly zoomValueLabel: LabelNode;
  private readonly muteCheckbox: CheckboxNode;

  private selected = 0;
  private open = false;

  constructor(cfg: SettingsModalConfig) {
    this.cfg = cfg;

    this.zoomValueLabel = label(zoomLabelText(cfg.getZoom()), { color: EDG.cyan });
    this.zoomSlider = slider({
      min: cfg.minZoom,
      max: cfg.maxZoom,
      value: cfg.getZoom(),
      step: 0.1,
      layout: { width: ZOOM_SLIDER_WIDTH },
      onChange: (z) => {
        cfg.setZoom(z);
        this.zoomValueLabel.text = zoomLabelText(cfg.getZoom());
      },
    });
    this.muteCheckbox = checkbox({
      checked: cfg.audioMuted.get(),
      label: "Mute sound",
      onChange: (v) => cfg.audioMuted.set(v),
    });
    const displayPanel = box({ direction: "column", gap: 8, align: "start" }, [
      label("Zoom level", { muted: true }),
      box({ direction: "row", gap: 8, align: "center" }, [this.zoomSlider, this.zoomValueLabel]),
      this.muteCheckbox,
    ]);

    const atmosphereRows: CheckboxNode[] = cfg.toggles.map((t) => {
      const cb = checkbox({
        checked: t.get(),
        label: t.label,
        onChange: (v) => t.set(v),
      });
      this.toggleBoxes.set(t.id, cb);
      return cb;
    });
    const atmospherePanel = box({ direction: "column", gap: 6, align: "start" }, atmosphereRows);

    const speedButtons: ButtonNode[] = [1, 2, 4].map((n) => button(`${n}x`, { onActivate: () => cfg.setSpeed(n) }));
    const speedPanel = box({ direction: "column", gap: 8, align: "start" }, [
      label("Simulation speed", { muted: true }),
      box({ direction: "row", gap: 6, align: "center" }, speedButtons),
    ]);

    this.tabPanels.push(displayPanel, atmospherePanel, speedPanel);

    const title = label("Settings");
    const closeBtn = button("Close", { onActivate: () => this.close() });
    const header = box({ direction: "row", gap: 16, align: "center" }, [title, closeBtn]);

    TABS.forEach((tab, i) => {
      const b = button(tab.label, { onActivate: () => this.selectTab(i) });
      this.tabButtons.push(b);
    });
    const tabRow = box({ direction: "row", gap: 6, align: "center" }, [...this.tabButtons]);

    this.root = panel({ direction: "column", gap: 12, align: "stretch" }, [header, tabRow, this.tabPanels[0]!]);

    this.selectTab(0);
  }

  selectTab(index: number): void {
    this.selected = index;
    this.tabButtons.forEach((b, i) => {
      b.state = i === index ? "active" : "normal";
    });
    const activePanel = this.tabPanels[index];
    if (activePanel !== undefined) this.root.children[2] = activePanel;
  }

  selectedTab(): number {
    return this.selected;
  }

  tabButtonNodes(): readonly ButtonNode[] {
    return this.tabButtons;
  }

  private syncFromState(): void {
    for (const t of this.cfg.toggles) {
      const cb = this.toggleBoxes.get(t.id);
      if (cb !== undefined) cb.checked = t.get();
    }
    const z = this.cfg.getZoom();
    this.zoomSlider.value = z;
    this.zoomValueLabel.text = zoomLabelText(z);
    this.muteCheckbox.checked = this.cfg.audioMuted.get();
  }

  isOpen(): boolean {
    return this.open;
  }

  show(): void {
    this.syncFromState();
    this.open = true;
  }

  close(): void {
    this.open = false;
  }

  toggle(): void {
    if (this.open) this.close();
    else this.show();
  }
}
