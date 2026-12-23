import { describe, it, expect, vi } from "vitest";
import { createGameOverPanel } from "./game-over";
import { assertFitsViewport, computeLayout, MIN_VIEWPORT } from "@engine/ui";
import type { UINode, ButtonNode } from "@engine/ui";
import type { FinalStandingRow, RunRecap } from "@farm/sim-core/snapshot";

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

const rows: FinalStandingRow[] = [
  {
    rank: 1,
    id: 1,
    name: "Pip",
    personality: "player",
    gold: 500,
    unsoldValue: 20,
    totalValue: 900,
    crops: { wheat: 3 },
  },
  {
    rank: 2,
    id: 2,
    name: "Rex",
    personality: "conservative",
    gold: 300,
    unsoldValue: 10,
    totalValue: 500,
    crops: {},
  },
];

describe("createGameOverPanel", () => {
  it("first refresh renders headline, standings, winner, and reports changed", () => {
    const panel = createGameOverPanel({ onShare: () => {}, onNewRun: () => {} });
    const recap: RunRecap = {
      standings: [
        { rank: 1, name: "Pip", personality: "player", totalValue: 900, gold: 500, midRankDelta: 1 },
        { rank: 2, name: "Rex", personality: "conservative", totalValue: 500, gold: 300, midRankDelta: 0 },
      ],
      arcs: ["Pip had a great season."],
      headline: "Pip wins!",
    };
    const changed = panel.refresh({ rows, finalDay: 100, seed: 0xc0ffee, recap, shareStatus: "" });
    expect(changed).toBe(true);

    const texts = labelTexts(panel.root);
    expect(texts).toContain("Pip wins!");
    expect(texts.some((t) => t.includes("Pip"))).toBe(true);
    expect(texts.some((t) => t.includes("Winner: Pip"))).toBe(true);
    expect(texts).toContain("Pip had a great season.");
  });

  it.each([
    [1, "final standings after 1 day"],
    [2, "final standings after 2 days"],
  ])("counts the run's days: %i", (finalDay, end) => {
    const panel = createGameOverPanel({ onShare: () => {}, onNewRun: () => {} });
    panel.refresh({ rows, finalDay, seed: 1, recap: null, shareStatus: "" });
    expect(
      labelTexts(panel.root)
        .find((t) => t.startsWith("Run #"))
        ?.endsWith(end),
    ).toBe(true);
  });

  it("falls back to plain row text when recap is null", () => {
    const panel = createGameOverPanel({ onShare: () => {}, onNewRun: () => {} });
    panel.refresh({ rows, finalDay: 50, seed: 1, recap: null, shareStatus: "" });
    const texts = labelTexts(panel.root);
    expect(texts.some((t) => t.includes("Rex") && t.includes("conservative"))).toBe(true);
  });

  it("wires the share button to onShare", () => {
    const onShare = vi.fn();
    const panel = createGameOverPanel({ onShare, onNewRun: () => {} });
    panel.refresh({ rows, finalDay: 50, seed: 1, recap: null, shareStatus: "" });
    const [shareBtn] = findButtons(panel.root);
    expect(shareBtn?.label).toBe("Share this run");
    shareBtn?.onActivate?.();
    expect(onShare).toHaveBeenCalledOnce();
  });

  it("has New run to the right of Share this run, wired to onNewRun", () => {
    const onNewRun = vi.fn();
    const panel = createGameOverPanel({ onShare: () => {}, onNewRun });
    panel.refresh({ rows, finalDay: 50, seed: 1, recap: null, shareStatus: "" });
    computeLayout(panel.root, 0, 0);
    const [shareBtn, newRunBtn] = findButtons(panel.root);
    expect(newRunBtn?.label).toBe("New run");
    expect(newRunBtn?.rect.y).toBe(shareBtn?.rect.y);
    expect(newRunBtn?.rect.x).toBeGreaterThan(shareBtn!.rect.x + shareBtn!.rect.width);
    newRunBtn?.onActivate?.();
    expect(onNewRun).toHaveBeenCalledOnce();
  });

  it("shows the share status text once set", () => {
    const panel = createGameOverPanel({ onShare: () => {}, onNewRun: () => {} });
    panel.refresh({ rows, finalDay: 50, seed: 1, recap: null, shareStatus: "" });
    const changed = panel.refresh({
      rows,
      finalDay: 50,
      seed: 1,
      recap: null,
      shareStatus: "copied URL to clipboard",
    });
    expect(changed).toBe(true);
    expect(labelTexts(panel.root)).toContain("copied URL to clipboard");
  });

  it("refresh returns false when nothing layout-affecting changed", () => {
    const panel = createGameOverPanel({ onShare: () => {}, onNewRun: () => {} });
    panel.refresh({ rows, finalDay: 50, seed: 1, recap: null, shareStatus: "" });
    const again = panel.refresh({ rows, finalDay: 50, seed: 1, recap: null, shareStatus: "" });
    expect(again).toBe(false);
  });
});

describe("the end panel at the smallest window", () => {
  const farmers: FinalStandingRow[] = Array.from({ length: 21 }, (_, i) => ({
    rank: i + 1,
    id: i,
    name: `Atticus-${i}`,
    personality: "conservative",
    gold: 99_999,
    unsoldValue: 9_999,
    totalValue: 99_999,
    crops: { radish: 99, wheat: 99, carrot: 99, tomato: 99, corn: 99, pumpkin: 99 },
  }));

  function recapWith(arc: (i: number) => string): RunRecap {
    return {
      standings: farmers.map((f) => ({ ...f, midRankDelta: 10 })),
      headline: "The story of the run: Final stretch: Hannah-10 and Hannah-6 separated by a handful of gold",
      arcs: Array.from({ length: 12 }, (_, i) => arc(i)),
      rivalries: Array.from({ length: 12 }, (_, i) => `Atticus-${i} against Hannah-10: 999 adverse events`),
    };
  }

  function laidOut(recap: RunRecap): { texts: string[]; root: UINode } {
    const panel = createGameOverPanel({ onShare: () => {}, onNewRun: () => {} });
    panel.refresh({ rows: farmers, finalDay: 100, seed: 0xc0ffee, recap, shareStatus: "copied URL to clipboard" });
    computeLayout(panel.root, 0, 0);
    return { texts: labelTexts(panel.root), root: panel.root };
  }

  it("holds 21 farmers, 12 arcs and 12 rivalries in 1280x640", () => {
    const { texts, root } = laidOut(recapWith((i) => `Atticus-${i}: steady all season, rarely left the top 11.`));
    assertFitsViewport(root, MIN_VIEWPORT, { includeContent: true });
    expect(texts.filter((t) => t.includes("steady all season"))).toHaveLength(12);
    expect(texts.filter((t) => t.includes("adverse events"))).toHaveLength(12);
  });

  it("puts Share this run above the standings", () => {
    const { root } = laidOut(recapWith((i) => `arc ${i}`));
    const share = findButtons(root)[0]!;
    const winner = findLabel(root, "Winner: ");
    expect(share.rect.y + share.rect.height).toBeLessThan(winner.rect.y);
    expect(share.rect.y).toBeGreaterThan(findLabel(root, "Run #").rect.y);
  });

  it("drops the last arcs first when the lines don't fit, and keeps every rivalry", () => {
    const long = (i: number): string => `arc ${i} ${"a long season of ups and downs ".repeat(8)}`;
    const { texts, root } = laidOut(recapWith(long));
    assertFitsViewport(root, MIN_VIEWPORT, { includeContent: true });
    const arcs = texts.filter((t) => t.startsWith("arc "));
    expect(arcs.length).toBeGreaterThan(0);
    expect(arcs.length).toBeLessThan(12);
    expect(arcs).toEqual(arcs.map((_, i) => long(i)));
    expect(texts.filter((t) => t.includes("adverse events"))).toHaveLength(12);
  });
});

function findLabel(node: UINode, start: string): UINode {
  const all: UINode[] = [node];
  for (const n of all) all.push(...n.children);
  return all.find((n) => n.kind === "label" && n.text.startsWith(start))!;
}
