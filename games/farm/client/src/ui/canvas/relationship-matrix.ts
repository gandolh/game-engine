import { EDG } from "@engine/core";
import { box, button, label, panel } from "@engine/ui";
import type { ContainerNode, LabelNode } from "@engine/ui";
import { personalityColor } from "../colors";
import type { PanelPrefs } from "@engine/ui";
import type { PanelId } from "../../main/panel-id";

export interface RelationshipMatrixData {
  farmers: Array<{ id: number; name: string; personality: string }>;
  trust: Record<number, Record<number, number>>;
}

function trustColor(value: number): string {
  if (value < 0.35) return EDG.red;
  if (value > 0.65) return EDG.green;
  return EDG.steel;
}

function initial(name: string): string {
  return name.length > 0 ? name.charAt(0).toUpperCase() : "?";
}

function computeSignature(farmers: RelationshipMatrixData["farmers"], trust: RelationshipMatrixData["trust"]): string {
  let s = `${farmers.length}:`;
  for (const f of farmers) s += `${f.id}${initial(f.name)}${f.personality[0] ?? ""};`;
  s += "|";
  for (const from of farmers) {
    const row = trust[from.id] ?? {};
    for (const to of farmers) {
      if (from.id === to.id) continue;
      s += `${Math.round((row[to.id] ?? 0.5) * 100)},`;
    }
  }
  return s;
}

export interface RelationshipMatrix {
  readonly root: ContainerNode;
  refresh(data: RelationshipMatrixData): boolean;
  toggleOpen(): void;
}

export function createRelationshipMatrix(prefs: PanelPrefs<PanelId>): RelationshipMatrix {
  const toggleBtn = button("Relations", { onActivate: () => doToggle() });
  const title = label("Relationships", { color: EDG.white });
  const caption = label("Who trusts whom. Read each row toward each column.", { color: EDG.steel });
  const legend = box({ direction: "row", gap: 10, align: "center" }, [
    label("ally", { color: EDG.green }),
    label("neutral", { color: EDG.steel }),
    label("rival", { color: EDG.red }),
  ]);
  const gridBox = box({ direction: "column", gap: 2, align: "stretch" }, []);

  const root = panel({ direction: "column", gap: 6, align: "stretch" }, [toggleBtn]);

  let lastSignature = "";
  let structureDirty = false;

  function restructure(): void {
    root.children = prefs.isOpen("relations") ? [toggleBtn, title, caption, legend, gridBox] : [toggleBtn];
  }

  function doToggle(): void {
    const nowOpen = prefs.toggle("relations");
    if (nowOpen) lastSignature = "";
    restructure();
    structureDirty = true;
  }

  restructure();

  function buildCell(text: string, color: string): LabelNode {
    return label(text, { color });
  }

  function rebuildGrid(farmers: RelationshipMatrixData["farmers"], trust: RelationshipMatrixData["trust"]): void {
    if (farmers.length === 0) {
      gridBox.children = [];
      return;
    }

    const headerRow = box({ direction: "row", gap: 4, align: "center" }, [
      buildCell(" ", EDG.steel),
      ...farmers.map((f) => buildCell(initial(f.name), personalityColor(f.personality))),
    ]);

    const bodyRows: ContainerNode[] = farmers.map((from) => {
      const rowCells: LabelNode[] = [buildCell(initial(from.name), personalityColor(from.personality))];
      for (const to of farmers) {
        if (from.id === to.id) {
          rowCells.push(buildCell("*", EDG.steel));
        } else {
          const fromRow = trust[from.id] ?? {};
          const value = fromRow[to.id] ?? 0.5;
          rowCells.push(buildCell(String(Math.round(value * 100)), trustColor(value)));
        }
      }
      return box({ direction: "row", gap: 4, align: "center" }, rowCells);
    });

    gridBox.children = [headerRow, ...bodyRows];
  }

  function refresh(data: RelationshipMatrixData): boolean {
    if (!prefs.isOpen("relations")) {
      if (structureDirty) {
        structureDirty = false;
        return true;
      }
      return false;
    }

    let changed = false;
    if (structureDirty) {
      structureDirty = false;
      changed = true;
    }

    const { farmers, trust } = data;
    const signature = computeSignature(farmers, trust);
    if (signature !== lastSignature) {
      lastSignature = signature;
      rebuildGrid(farmers, trust);
      changed = true;
    }

    return changed;
  }

  return { root, refresh, toggleOpen: doToggle };
}
