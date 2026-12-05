import { EDG } from "@engine/core";
import { box, button, label, panel } from "@engine/ui";
import type { ButtonNode, ContainerNode, LabelNode } from "@engine/ui";
import { scroll, computeScrollContent, clampScroll, scrollBy } from "@engine/ui";
import type { ScrollViewportNode } from "@engine/ui";
import type { ObserverSnapshot } from "@farm/sim-core/snapshot";

const LIST_HEIGHT = 280;
const LIST_WIDTH = 340;

const MAX_ROW_CHARS = 36;

function clampLine(s: string): string {
  return s.length <= MAX_ROW_CHARS ? s : `${s.slice(0, MAX_ROW_CHARS - 2)}..`;
}

export interface ObserverPanelActions {
  onSelectFarmer(id: number | null): void;
}

export interface ObserverPanel {
  readonly root: ContainerNode;
  refresh(snapshot: ObserverSnapshot): boolean;
  wheel(dy: number): void;
}

function capitalize(s: string): string {
  return s.length === 0 ? s : s.charAt(0).toUpperCase() + s.slice(1);
}

function cropSummary(crops: ObserverSnapshot["farmers"][number]["crops"]): string {
  const parts = Object.entries(crops)
    .filter(([, qty]) => (qty ?? 0) > 0)
    .map(([k, qty]) => `${k.slice(0, 3).toUpperCase()}:${qty}`);
  return parts.length > 0 ? parts.join(" ") : "-";
}

function farmerRowText(farmer: ObserverSnapshot["farmers"][number], focused: boolean): string {
  const gh = farmer.hasGreenhouse ? " [GH]" : "";
  const s = farmer.skills;
  const apText = farmer.apPenaltyPending
    ? `AP: ${farmer.apCurrent}/${farmer.apMax} (penalty)`
    : `AP: ${farmer.apCurrent}/${farmer.apMax}`;
  const lines = [
    `${farmer.name} (${farmer.personality})`,
    clampLine(`Gold: ${farmer.gold}  Crops: ${cropSummary(farmer.crops)}`),
    `State: ${farmer.fsm}`,
    apText,
    `Region: ${farmer.region}`,
    `Skills: Fa${s.farming} Fo${s.foraging} Fi${s.fishing} Mi${s.mining}${gh}`,
  ];
  if (focused) {
    const current = farmer.currentIntention ?? "(idle)";
    const next = farmer.nextIntention ?? "(none)";
    const reasonLines = farmer.reasons.length > 0 ? farmer.reasons.join("; ") : "(no reason)";
    lines.push(clampLine(`Now: ${current}`));
    lines.push(clampLine(`Next: ${next}`));
    lines.push(clampLine(reasonLines));
  }
  return lines.join("\n");
}

export function createObserverPanel(actions: ObserverPanelActions): ObserverPanel {
  const headerLbl = label("Day 1", { color: EDG.white });
  const hintLbl = label("Click a farmer to follow them", { color: EDG.steel });
  const resetBtn = button("Reset view", {
    onActivate: () => {
      focusedId = null;
      actions.onSelectFarmer(null);
    },
  });
  const weatherLbl = label("", { color: EDG.silver });
  const forecastLbl = label("", { color: EDG.steel });

  const rowCache = new Map<number, ButtonNode>();
  const vp: ScrollViewportNode = scroll({ width: LIST_WIDTH, height: LIST_HEIGHT }, []);
  vp.rect = { x: 0, y: 0, width: LIST_WIDTH, height: LIST_HEIGHT };
  const visibleRows = box(
    { direction: "column", gap: 0, align: "stretch", padding: 0, width: LIST_WIDTH, height: LIST_HEIGHT },
    [],
  );

  const root = panel({ direction: "column", gap: 6, align: "stretch" }, [
    headerLbl,
    hintLbl,
    resetBtn,
    weatherLbl,
    forecastLbl,
    visibleRows,
  ]);

  let focusedId: number | null = null;
  let changed = false;
  let firstRefresh = true;

  function setText(lbl: LabelNode, text: string): void {
    if (lbl.text !== text) {
      lbl.text = text;
      changed = true;
    }
  }

  function selectFarmer(id: number): void {
    if (focusedId === id) {
      focusedId = null;
      actions.onSelectFarmer(null);
    } else {
      focusedId = id;
      actions.onSelectFarmer(id);
    }
  }

  function syncVisibleRows(): void {
    computeScrollContent(vp, undefined, { direction: "column", gap: 0 });
    vp.rect = { x: visibleRows.rect.x, y: visibleRows.rect.y, width: LIST_WIDTH, height: LIST_HEIGHT };
    clampScroll(vp);

    const { x: vpX, y: vpY, width: vpW, height: vpH } = vp.rect;
    const ox = vpX - vp.scrollOffset.x;
    const oy = vpY - vp.scrollOffset.y;

    const visible: ButtonNode[] = [];
    for (const child of vp.children) {
      const translated = {
        x: child.rect.x + ox,
        y: child.rect.y + oy,
        width: child.rect.width,
        height: child.rect.height,
      };
      const overlaps =
        translated.x < vpX + vpW &&
        translated.x + translated.width > vpX &&
        translated.y < vpY + vpH &&
        translated.y + translated.height > vpY;
      if (!overlaps) continue;
      if (translated.y + translated.height > vpY + vpH && visible.length > 0) break;
      child.rect = translated;
      visible.push(child as ButtonNode);
    }

    if (visibleRows.children.length !== visible.length || visibleRows.children.some((c, i) => c !== visible[i])) {
      changed = true;
    }
    visibleRows.children = visible;
  }

  function refresh(snapshot: ObserverSnapshot): boolean {
    changed = false;

    const seasonLabel = capitalize(snapshot.season);
    setText(headerLbl, seasonLabel.length > 0 ? `Day ${snapshot.day}, ${seasonLabel}` : `Day ${snapshot.day}`);
    setText(weatherLbl, `Weather: ${snapshot.weather.condition} (x${snapshot.weather.multiplier.toFixed(2)})`);
    const forecastEntries = snapshot.forecast.map((f) => `  ${f.condition} ~${Math.round(f.confidence * 100)}%`);
    setText(forecastLbl, forecastEntries.length > 0 ? `Forecast:\n${forecastEntries.join("\n")}` : "Forecast: none");

    const focused = focusedId !== null ? snapshot.farmers.find((f) => f.id === focusedId) : undefined;
    if (focusedId !== null && focused === undefined) {
      focusedId = null;
    }
    const resetLabel = focused !== undefined ? `Unfollow ${focused.name}` : "Reset view";
    if (resetBtn.label !== resetLabel) {
      resetBtn.label = resetLabel;
      changed = true;
    }
    const hintVisible = focused === undefined;
    if (hintVisible !== (hintLbl.opacity !== 0)) changed = true;
    hintLbl.opacity = hintVisible ? 1 : 0;

    const sorted = [...snapshot.farmers].sort((a, b) => a.id - b.id);
    const currentIds = new Set(sorted.map((f) => f.id));
    for (const id of rowCache.keys()) {
      if (!currentIds.has(id)) {
        rowCache.delete(id);
        changed = true;
      }
    }

    for (const farmer of sorted) {
      let row = rowCache.get(farmer.id);
      if (row === undefined) {
        row = button("", { onActivate: () => selectFarmer(farmer.id) });
        rowCache.set(farmer.id, row);
        changed = true;
      }

      const isFocused = farmer.id === focusedId;
      const text = farmerRowText(farmer, isFocused);
      if (row.label !== text) {
        row.label = text;
        changed = true;
      }
      row.state = isFocused ? "active" : "normal";
    }

    const nextChildren = sorted.map((f) => rowCache.get(f.id)!);
    if (vp.children.length !== nextChildren.length || vp.children.some((c, i) => c !== nextChildren[i])) {
      vp.children = nextChildren;
      changed = true;
    }

    syncVisibleRows();

    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  function wheel(dy: number): void {
    scrollBy(vp, 0, dy);
    syncVisibleRows();
  }

  return { root, refresh, wheel };
}
