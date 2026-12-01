import { describe, it, expect } from "vitest";
import { createPanelPrefs } from "./index";

const FARM_KEY = "farm.ui.panels.v1";
const FARM_IDS = ["observer", "slate", "events", "relations", "wealth", "column"] as const;
type FarmPanelId = (typeof FARM_IDS)[number];

const CITADEL_KEY = "citadel.ui.panels.v1";
const CITADEL_IDS = ["status"] as const;
const CITADEL_DEFAULTS: Record<"status", boolean> = { status: true };

function fakeStorage(seed: Record<string, string> = {}): Storage {
  const m = new Map(Object.entries(seed));
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k: string) => m.get(k) ?? null,
    key: (i: number) => [...m.keys()][i] ?? null,
    removeItem: (k: string) => {
      m.delete(k);
    },
    setItem: (k: string, v: string) => {
      m.set(k, v);
    },
  };
}

function farmPrefs(storage: Storage) {
  return createPanelPrefs<FarmPanelId>({ storageKey: FARM_KEY, ids: FARM_IDS, storage });
}

function citadelPrefs(storage: Storage) {
  return createPanelPrefs<"status">({
    storageKey: CITADEL_KEY,
    ids: CITADEL_IDS,
    defaults: CITADEL_DEFAULTS,
    storage,
  });
}

describe("production panel-prefs — a pre-promotion saved layout still restores", () => {
  it("Farm: restores the saved ids, and ids absent from the blob stay closed", () => {
    const prefs = farmPrefs(
      fakeStorage({ [FARM_KEY]: JSON.stringify({ wealth: true, events: true, observer: false }) }),
    );
    expect(prefs.isOpen("wealth")).toBe(true);
    expect(prefs.isOpen("events")).toBe(true);
    expect(prefs.isOpen("observer")).toBe(false);
    expect(prefs.isOpen("slate")).toBe(false);
    expect(prefs.isOpen("relations")).toBe(false);
    expect(prefs.isOpen("column")).toBe(false);
  });

  it("Farm: every shipped panel defaults CLOSED — the gained per-id-defaults capability is unused", () => {
    const prefs = farmPrefs(fakeStorage());
    for (const id of FARM_IDS) {
      expect(prefs.isOpen(id), `Farm panel "${id}" must ship closed`).toBe(false);
    }
  });

  it("Citadel: status ships OPEN on a fresh install", () => {
    expect(citadelPrefs(fakeStorage()).isOpen("status")).toBe(true);
  });

  it("Citadel: a stored `false` beats the open default — a player who closed it keeps it closed", () => {
    const prefs = citadelPrefs(fakeStorage({ [CITADEL_KEY]: JSON.stringify({ status: false }) }));
    expect(prefs.isOpen("status")).toBe(false);
  });

  it("writes land under the same key a pre-promotion build would read back", () => {
    const storage = fakeStorage();
    farmPrefs(storage).setOpen("wealth", true);
    const raw = storage.getItem(FARM_KEY);
    expect(raw, `nothing was written under "${FARM_KEY}"`).not.toBeNull();
    expect(JSON.parse(raw ?? "{}")).toMatchObject({ wealth: true });
  });

  it("a corrupt blob degrades to defaults rather than throwing", () => {
    expect(citadelPrefs(fakeStorage({ [CITADEL_KEY]: "{not json" })).isOpen("status")).toBe(true);
  });
});
