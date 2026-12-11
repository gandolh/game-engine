import { box, button, panel } from "@engine/ui";
import type { ButtonNode, ContainerNode } from "@engine/ui";
import type { ObserverSnapshot, SnapshotWealthSeries } from "@farm/sim-core/snapshot";
import { createObserverPanel } from "./observer-panel";
import type { ObserverPanel, ObserverPanelActions } from "./observer-panel";
import { createSlateBillboard } from "./slate-billboard";
import type { SlateBillboard, SlateEntry } from "./slate-billboard";
import { createEventFeed } from "./event-feed";
import type { EventFeed, EventFeedRow } from "./event-feed";
import type { RelationshipMatrix, RelationshipMatrixData } from "./relationship-matrix";
import type { WealthGraph, WealthToggle } from "./wealth-graph";
import type { PanelPrefs } from "@engine/ui";
import type { PanelId } from "../../main/panel-id";

export type RightColumnSectionId = "observer" | "slate" | "events";

const SECTION_PANEL_ID: Record<RightColumnSectionId, PanelId> = {
  observer: "observer",
  slate: "slate",
  events: "events",
};

const SECTION_TOGGLE_LABEL: Record<RightColumnSectionId, string> = {
  observer: "Farmers",
  slate: "Shop",
  events: "Activity",
};

export interface RightColumnState {
  observer: ObserverSnapshot;
  slate: ReadonlyArray<SlateEntry>;
  events: readonly EventFeedRow[];
  relationships: RelationshipMatrixData;
  wealthSeries: SnapshotWealthSeries[];
}

export interface RightColumnExtras {
  relationshipMatrix: RelationshipMatrix;
  wealthToggle: WealthToggle;
  wealthGraph: WealthGraph;
}

export interface RightColumn {
  readonly root: ContainerNode;
  refresh(state: RightColumnState): boolean;
  wheel(x: number, y: number, dy: number): boolean;
  toggleSection(id: RightColumnSectionId): void;
  readonly observerPanel: ObserverPanel;
  readonly slateBillboard: SlateBillboard;
  readonly eventFeed: EventFeed;
}

function containsPoint(node: ContainerNode, x: number, y: number): boolean {
  const { x: rx, y: ry, width, height } = node.rect;
  return x >= rx && x < rx + width && y >= ry && y < ry + height;
}

interface Section {
  readonly sectionBox: ContainerNode;
  readonly toggleBtn: ButtonNode;
  sync(): void;
}

export function createRightColumn(
  actions: ObserverPanelActions,
  prefs: PanelPrefs<PanelId>,
  extras: RightColumnExtras,
): RightColumn {
  const observerPanel = createObserverPanel(actions);
  const slateBillboard = createSlateBillboard();
  const eventFeed = createEventFeed();
  const { relationshipMatrix, wealthToggle, wealthGraph } = extras;

  const panelRootFor: Record<RightColumnSectionId, ContainerNode> = {
    observer: observerPanel.root,
    slate: slateBillboard.root,
    events: eventFeed.root,
  };

  let structureDirty = false;

  function isOpen(id: RightColumnSectionId): boolean {
    return prefs.isOpen(SECTION_PANEL_ID[id]);
  }

  function makeSection(id: RightColumnSectionId): Section {
    const panelRoot = panelRootFor[id];
    const toggleBtn = button(SECTION_TOGGLE_LABEL[id], {
      onActivate: () => {
        prefs.toggle(SECTION_PANEL_ID[id]);
        section.sync();
        structureDirty = true;
      },
    });
    const sectionBox = box({ direction: "column", gap: 0, align: "stretch" }, [toggleBtn]);
    const section: Section = {
      sectionBox,
      toggleBtn,
      sync(): void {
        sectionBox.children = isOpen(id) ? [toggleBtn, panelRoot] : [toggleBtn];
      },
    };
    section.sync();
    return section;
  }

  const sections: Record<RightColumnSectionId, Section> = {
    observer: makeSection("observer"),
    slate: makeSection("slate"),
    events: makeSection("events"),
  };

  const wealthSection = box({ direction: "column", gap: 0, align: "stretch" }, [wealthToggle.root]);
  function syncWealth(): void {
    const want = wealthToggle.isOpen() ? [wealthToggle.root, wealthGraph.root] : [wealthToggle.root];
    if (wealthSection.children.length !== want.length || wealthSection.children.some((c, i) => c !== want[i])) {
      wealthSection.children = want;
    }
  }
  syncWealth();

  const sectionsBox = box({ direction: "column", gap: 0, align: "stretch" }, [
    sections.observer.sectionBox,
    sections.slate.sectionBox,
    sections.events.sectionBox,
    relationshipMatrix.root,
    wealthSection,
  ]);

  const MASTER_ID: PanelId = "column";
  function masterOpen(): boolean {
    return prefs.isOpen(MASTER_ID);
  }
  function masterLabel(): string {
    return masterOpen() ? "- Panels" : "+ Panels";
  }
  const masterBtn = button(masterLabel(), {
    onActivate: () => {
      prefs.toggle(MASTER_ID);
      syncMaster();
      structureDirty = true;
    },
  });

  const root = panel({ direction: "column", gap: 0, align: "stretch", padding: 0 }, []);

  function syncMaster(): void {
    masterBtn.label = masterLabel();
    root.children = masterOpen() ? [masterBtn, sectionsBox] : [masterBtn];
  }
  syncMaster();

  function toggleSection(id: RightColumnSectionId): void {
    prefs.toggle(SECTION_PANEL_ID[id]);
    sections[id].sync();
    structureDirty = true;
  }

  function refresh(state: RightColumnState): boolean {
    const dirty = structureDirty;
    structureDirty = false;

    if (!masterOpen()) return dirty;

    const a = isOpen("observer") ? observerPanel.refresh(state.observer) : false;
    const b = isOpen("slate") ? slateBillboard.refresh(state.slate) : false;
    const c = isOpen("events") ? eventFeed.refresh(state.events) : false;
    const d = relationshipMatrix.refresh(state.relationships);
    const wealthDirty = wealthToggle.refresh();
    wealthGraph.setSeries(state.wealthSeries);
    if (wealthDirty) syncWealth();
    return dirty || a || b || c || d || wealthDirty;
  }

  function wheel(x: number, y: number, dy: number): boolean {
    if (!masterOpen()) return false;
    if (isOpen("observer") && containsPoint(observerPanel.root, x, y)) {
      observerPanel.wheel(dy);
      return true;
    }
    if (isOpen("slate") && containsPoint(slateBillboard.root, x, y)) {
      slateBillboard.wheel(dy);
      return true;
    }
    if (isOpen("events") && containsPoint(eventFeed.root, x, y)) {
      eventFeed.wheel(dy);
      return true;
    }
    return false;
  }

  return {
    root,
    refresh,
    wheel,
    toggleSection,
    observerPanel,
    slateBillboard,
    eventFeed,
  };
}
