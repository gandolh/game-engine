import { describe, it, expect } from "vitest";
import { assertFitsViewport, computeLayout, MIN_VIEWPORT } from "@engine/ui";
import type { ButtonNode, UINode } from "@engine/ui";
import { createPlaybackControls, type PlaybackActions, type PlaybackState } from "./playback-controls";

function walk(node: UINode, out: UINode[] = []): UINode[] {
  out.push(node);
  for (const c of node.children) walk(c, out);
  return out;
}
function buttons(root: UINode): ButtonNode[] {
  return walk(root).filter((n): n is ButtonNode => n.kind === "button");
}
function buttonByLabel(root: UINode, label: string): ButtonNode | undefined {
  return buttons(root).find((b) => b.label === label);
}
function noopActions(overrides: Partial<PlaybackActions> = {}): PlaybackActions {
  return {
    togglePause: () => {},
    setSpeed: () => {},
    step: () => {},
    skipToHighlight: () => {},
    ...overrides,
  };
}
function state(overrides: Partial<PlaybackState> = {}): PlaybackState {
  return { paused: false, speed: 1, ...overrides };
}

describe("createPlaybackControls — buttons & commands", () => {
  it("wires Pause/Step/Skip/Speed buttons to the actions", () => {
    const calls: string[] = [];
    const speeds: number[] = [];
    const pc = createPlaybackControls(
      noopActions({
        togglePause: () => calls.push("pause"),
        step: () => calls.push("step"),
        skipToHighlight: () => calls.push("skip"),
        setSpeed: (n) => speeds.push(n),
      }),
    );
    buttonByLabel(pc.root, "Pause")?.onActivate?.();
    buttonByLabel(pc.root, "Step")?.onActivate?.();
    buttonByLabel(pc.root, "Skip")?.onActivate?.();
    buttonByLabel(pc.root, "1x")?.onActivate?.();
    buttonByLabel(pc.root, "2x")?.onActivate?.();
    buttonByLabel(pc.root, "4x")?.onActivate?.();
    expect(calls).toEqual(["pause", "step", "skip"]);
    expect(speeds).toEqual([1, 2, 4]);
  });

  it("flips the pause button label between Pause and Resume", () => {
    const pc = createPlaybackControls(noopActions());
    pc.refresh(state({ paused: false }));
    expect(buttons(pc.root).some((b) => b.label === "Pause")).toBe(true);
    pc.refresh(state({ paused: true }));
    expect(buttons(pc.root).some((b) => b.label === "Resume")).toBe(true);
  });

  it("disables Step while running and enables it while paused", () => {
    const pc = createPlaybackControls(noopActions());
    pc.refresh(state({ paused: false }));
    expect(buttonByLabel(pc.root, "Step")?.state).toBe("disabled");
    pc.refresh(state({ paused: true }));
    expect(buttonByLabel(pc.root, "Step")?.state).toBe("normal");
  });

  it("highlights the active speed button and rests the others", () => {
    const pc = createPlaybackControls(noopActions());
    pc.refresh(state({ speed: 2 }));
    expect(buttonByLabel(pc.root, "2x")?.state).toBe("active");
    expect(buttonByLabel(pc.root, "1x")?.state).toBe("normal");
    expect(buttonByLabel(pc.root, "4x")?.state).toBe("normal");
  });

  it("reports content-changed on the pause label flip, not on speed highlight alone", () => {
    const pc = createPlaybackControls(noopActions());
    expect(pc.refresh(state())).toBe(true);
    expect(pc.refresh(state())).toBe(false);
    expect(pc.refresh(state({ paused: true }))).toBe(true);
    expect(pc.refresh(state({ paused: true, speed: 2 }))).toBe(false);
  });
});

describe("createPlaybackControls — help modal", () => {
  it("starts closed (getHelpRoot returns null)", () => {
    const pc = createPlaybackControls(noopActions());
    expect(pc.isHelpOpen()).toBe(false);
    expect(pc.getHelpRoot()).toBeNull();
  });

  it("the ? button toggles the help modal open", () => {
    const pc = createPlaybackControls(noopActions());
    buttonByLabel(pc.root, "?")?.onActivate?.();
    expect(pc.isHelpOpen()).toBe(true);
    expect(pc.getHelpRoot()).not.toBeNull();
  });

  it("openHelp/closeHelp/toggleHelp drive the same open flag", () => {
    const pc = createPlaybackControls(noopActions());
    pc.openHelp();
    expect(pc.isHelpOpen()).toBe(true);
    pc.closeHelp();
    expect(pc.isHelpOpen()).toBe(false);
    pc.toggleHelp();
    expect(pc.isHelpOpen()).toBe(true);
  });

  it("the modal's Close button closes it", () => {
    const pc = createPlaybackControls(noopActions());
    pc.openHelp();
    const helpRoot = pc.getHelpRoot();
    expect(helpRoot).not.toBeNull();
    buttonByLabel(helpRoot!, "Close")?.onActivate?.();
    expect(pc.isHelpOpen()).toBe(false);
    expect(pc.getHelpRoot()).toBeNull();
  });
});

describe("the help panel at the smallest window", () => {
  it("holds Close and every row in 1280x640", () => {
    const pc = createPlaybackControls(noopActions());
    pc.openHelp();
    const root = pc.getHelpRoot()!;
    computeLayout(root, 0, 0);

    assertFitsViewport(root, MIN_VIEWPORT, { includeContent: true });
    // The panel too: its border and padding reach past the last label.
    expect(root.rect.width).toBeLessThanOrEqual(MIN_VIEWPORT.width);
    expect(root.rect.height).toBeLessThanOrEqual(MIN_VIEWPORT.height);
    // 18 keys, 8 tools, 4 personalities and 6 farmer states.
    expect(helpRows(root).size).toBe(36);
  });
});

describe("the help's keys", () => {
  it("says a right click uses the tool and E opens the bag, with Tab, J and M", () => {
    const pc = createPlaybackControls(noopActions());
    buttonByLabel(pc.root, "?")?.onActivate?.();
    const rows = helpRows(pc.getHelpRoot()!);

    expect(rows.get("Right click")).toBe("Use the selected hotbar tool on a tile next to you");
    expect(rows.get("E")).toBe("Open or close your bag");
    expect(rows.get("Tab")).toBe("Show/hide standings");
    expect(rows.get("J")).toBe("Show/hide the notice board and standings post");
    expect(rows.get("M")).toBe("Mute / unmute sound");
    expect(walk(pc.getHelpRoot()!).map((n) => (n.kind === "label" ? n.text : ""))).toContain(
      "Tools (select 1-8, use with a right click)",
    );
  });
});

/** A help row is a box of two labels: the key and what it does. */
function helpRows(node: UINode, out = new Map<string, string>()): Map<string, string> {
  const [key, desc] = node.children;
  if (node.children.length === 2 && key?.kind === "label" && desc?.kind === "label") out.set(key.text, desc.text);
  for (const child of node.children) helpRows(child, out);
  return out;
}
