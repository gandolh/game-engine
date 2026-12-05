import { describe, it, expect } from "vitest";
import type { Grade } from "../combat/types";
import {
  alwaysAttack,
  careful,
  classIChild,
  classIIChild,
  classIVChild,
  flatProfile,
  intentAware,
  playBatch,
  type BatchSummary,
  type Policy,
  type Profile,
} from "./simulated-player";

describe("simulated player", () => {
  it("gives the same summary twice for 100 seeds", () => {
    expect(playBatch(100, classIIChild, careful)).toEqual(playBatch(100, classIIChild, careful));
  });

  it("careful win rate does not fall as accuracy rises", () => {
    const rates = [0.5, 0.8, 1.0].map((a) => playBatch(100, flatProfile(a), careful).winRate);
    expect(rates[1]).toBeGreaterThanOrEqual(rates[0] ?? 0);
    expect(rates[2]).toBeGreaterThanOrEqual(rates[1] ?? 0);
  });
});

const PRESETS: readonly (readonly [string, Profile])[] = [
  ["classIChild", classIChild],
  ["classIIChild", classIIChild],
  ["classIVChild", classIVChild],
];
const POLICIES: readonly (readonly [string, Policy])[] = [
  ["alwaysAttack", alwaysAttack],
  ["careful", careful],
  ["intentAware", intentAware],
];

function row(profile: string, policy: string, s: BatchSummary): string {
  return `| ${profile} | ${policy} | ${s.runs} | ${s.wins} | ${(s.winRate * 100).toFixed(1)}% | ${s.endRows.join(" / ")} |`;
}

const CLASSES: readonly (readonly [string, Grade])[] = [
  ["I", 1],
  ["II", 2],
  ["III", 3],
  ["IV", 4],
];

describe("the run's class (brief 45)", () => {
  it("a run picked at class IV plays exactly the fixed ladder", () => {
    expect(playBatch(40, classIVChild, careful, 4)).toEqual(playBatch(40, classIVChild, careful));
  });

  it("a lower class is a different run", () => {
    expect(playBatch(20, classIChild, careful, 1)).not.toEqual(playBatch(20, classIChild, careful));
  });
});

describe("intentAware", () => {
  const view = { hp: 30, maxHp: 30, intent: 6 } as const;
  it("raises Scut against a heavy hit, even at full PS", () => {
    expect(intentAware({ ...view, intentKind: "heavy", intent: 11 })).toBe("shield");
  });
  it("heals into a guard when a full Vindecă fits, else attacks", () => {
    expect(intentAware({ ...view, intentKind: "guard", hp: 22 })).toBe("heal");
    expect(intentAware({ ...view, intentKind: "guard", hp: 23 })).toBe("attack");
  });
  it("plays careful against a strike", () => {
    expect(intentAware({ ...view, intentKind: "strike", hp: 11 })).toBe("heal");
    expect(intentAware({ ...view, intentKind: "strike", hp: 12 })).toBe("attack");
  });
});

describe.skipIf(process.env["BALANCE"] !== "1")("balance table", () => {
  it("prints win rates for every preset and policy", () => {
    const lines = [
      "| profile | policy | runs | wins | win rate | ended on row 0 / 1 / 2 / 3 / 4 / 5 / 6 |",
      "| --- | --- | --- | --- | --- | --- |",
    ];
    for (const [pn, profile] of PRESETS) {
      for (const [qn, policy] of POLICIES) lines.push(row(pn, qn, playBatch(200, profile, policy)));
    }
    lines.push(
      "",
      "| profile | class (careful) | runs | wins | win rate | ended on row 0 / 1 / 2 / 3 / 4 / 5 / 6 |",
      "| --- | --- | --- | --- | --- | --- |",
    );
    for (const [pn, profile] of PRESETS) {
      for (const [cn, cls] of CLASSES) lines.push(row(pn, cn, playBatch(200, profile, careful, cls)));
    }
    process.stdout.write(`${lines.join("\n")}\n`);
    expect(lines).toHaveLength(5 + PRESETS.length * (POLICIES.length + CLASSES.length));
  }, 600_000);
});
