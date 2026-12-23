import { describe, it, expect, vi, afterEach } from "vitest";
import { createHomeScreen, formatSeed, parseSeed, DEFAULT_SEED, SEED_RULE } from "./home-screen";
import { MIN_VIEWPORT, assertFitsViewport, computeLayout } from "@engine/ui";
import type { UINode, ButtonNode } from "@engine/ui";
import { DEFAULT_FARMER_SPECS } from "@farm/sim-core/sim-bootstrap";

function labelTexts(node: UINode, out: string[] = []): string[] {
  if (node.kind === "label") out.push(node.text);
  for (const child of node.children) labelTexts(child, out);
  return out;
}

function findButtons(node: UINode, out: ButtonNode[] = []): ButtonNode[] {
  if (node.kind === "button") out.push(node);
  for (const child of node.children) findButtons(child, out);
  return out;
}

describe("parseSeed / formatSeed", () => {
  it.each([
    ["0xFF", 255],
    ["42", 42],
    [" 42 ", 42],
    ["0", 0],
    ["4294967295", 4294967295],
    ["0xffffffff", 4294967295],
  ])("takes %j", (raw, seed) => {
    expect(parseSeed(raw)).toBe(seed);
  });

  it.each(["", "not a number", "-5", "1.5", "1e5", "4294967296", "12345678901", "0x", "0x100000000", "0xfg", "ff"])(
    "takes no seed from %j",
    (raw) => {
      expect(parseSeed(raw)).toBeNull();
    },
  );

  it("formats a seed as 0x-prefixed hex", () => {
    expect(formatSeed(255)).toBe("0xff");
  });
});

describe("createHomeScreen", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it("creates a DOM seed input appended to the document, prefilled with the default seed", () => {
    const screen = createHomeScreen({ onStart: () => {} });
    expect(screen.seedInputEl).toBeInstanceOf(HTMLInputElement);
    expect(document.body.contains(screen.seedInputEl)).toBe(true);
    expect(screen.seedInputEl.value).toBe(formatSeed(DEFAULT_SEED));
    screen.destroy();
  });

  it("getSeedValue reads the DOM input's current value", () => {
    const screen = createHomeScreen({ onStart: () => {} });
    screen.seedInputEl.value = "0x1234";
    expect(screen.getSeedValue()).toBe(0x1234);
    screen.destroy();
  });

  it("renders title/subtitle/hint labels and Start + Randomize buttons in canvas", () => {
    const screen = createHomeScreen({ onStart: () => {} }, { title: "Farm Valley" });
    const texts = labelTexts(screen.root);
    expect(texts).toContain("Farm Valley");
    expect(texts).toContain("Press Enter or click Start");

    const buttons = findButtons(screen.root);
    expect(buttons.map((b) => b.label)).toEqual(expect.arrayContaining(["Start", "Randomize"]));
    screen.destroy();
  });

  it("Start button calls onStart with the parsed seed value", () => {
    const onStart = vi.fn();
    const screen = createHomeScreen({ onStart });
    screen.seedInputEl.value = "0xABCD";
    const buttons = findButtons(screen.root);
    const startBtn = buttons.find((b) => b.label === "Start");
    startBtn?.onActivate?.();
    expect(onStart).toHaveBeenCalledWith(0xabcd);
    screen.destroy();
  });

  it("Enter in the seed input triggers onStart", () => {
    const onStart = vi.fn();
    const screen = createHomeScreen({ onStart });
    screen.seedInputEl.value = "0x99";
    screen.seedInputEl.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(onStart).toHaveBeenCalledWith(0x99);
    screen.destroy();
  });

  it("a seed out of range starts nothing and says what a seed is, until it is one", () => {
    const onStart = vi.fn();
    const screen = createHomeScreen({ onStart });
    const startBtn = findButtons(screen.root).find((b) => b.label === "Start")!;
    const type = (text: string): void => {
      screen.seedInputEl.value = text;
      screen.seedInputEl.dispatchEvent(new Event("input"));
    };

    type("12345678901");
    expect(labelTexts(screen.root)).not.toContain(SEED_RULE);
    startBtn.onActivate?.();
    screen.seedInputEl.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(onStart).not.toHaveBeenCalled();
    expect(labelTexts(screen.root)).toContain(SEED_RULE);
    expect(screen.seedInputEl.getAttribute("aria-invalid")).toBe("true");

    type("1234567890");
    expect(labelTexts(screen.root)).not.toContain(SEED_RULE);
    expect(screen.seedInputEl.getAttribute("aria-invalid")).toBe("false");
    startBtn.onActivate?.();
    expect(onStart.mock.calls).toEqual([[1234567890]]);
    screen.destroy();
  });

  it("Randomize button writes a fresh seed into the DOM input and calls onRandomize", () => {
    const onRandomize = vi.fn();
    const screen = createHomeScreen({ onStart: () => {}, onRandomize });
    const before = screen.seedInputEl.value;
    const buttons = findButtons(screen.root);
    const randomizeBtn = buttons.find((b) => b.label === "Randomize");
    randomizeBtn?.onActivate?.();
    expect(screen.seedInputEl.value).not.toBe(before);
    expect(onRandomize).toHaveBeenCalledOnce();
    screen.destroy();
  });

  it("destroy removes the DOM seed input", () => {
    const screen = createHomeScreen({ onStart: () => {} });
    expect(document.body.contains(screen.seedInputEl)).toBe(true);
    screen.destroy();
    expect(document.body.contains(screen.seedInputEl)).toBe(false);
  });
});

describe("home screen copy and fit (playtest-04)", () => {
  const noop = { onStart: () => {}, onRandomize: () => {} };

  it("states the rival count that the roster actually produces", () => {
    const screen = createHomeScreen(noop);
    const texts = labelTexts(screen.root).join(" ");
    const expected = DEFAULT_FARMER_SPECS.filter((f) => f.player !== true).length;

    expect(texts).toContain(`${expected} BDI rivals`);
    expect(expected).toBeGreaterThan(4);
    expect(texts).not.toContain("four BDI rivals");
    screen.destroy();
  });

  it("keeps the controls hint intact, and on its own line", () => {
    const screen = createHomeScreen(noop);
    const texts = labelTexts(screen.root);
    expect(texts).toContain(
      "WASD or arrows to move, right click to use a tool, E for your bag, Space to find yourself.",
    );
    expect(texts.find((t) => t.includes("BDI rivals"))).not.toContain("WASD");
    screen.destroy();
  });

  it("every label and control fits the minimum viewport", () => {
    const screen = createHomeScreen(noop);
    screen.setSeedText("a word");
    screen.seedInputEl.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(labelTexts(screen.root)).toContain(SEED_RULE);
    computeLayout(screen.root, 0, 0, undefined, { width: MIN_VIEWPORT.width, height: MIN_VIEWPORT.height });
    assertFitsViewport(screen.root, MIN_VIEWPORT, { what: "Farm home screen", includeContent: true });
    screen.destroy();
  });
});
