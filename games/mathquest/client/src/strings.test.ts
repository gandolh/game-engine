import { describe, it, expect } from "vitest";
import { CHARM_ITEMS } from "@mathquest/sim-core";
import { getStrings, STRINGS_EN, STRINGS_RO, type Strings } from "./strings";

function keysOf(s: Strings): string[] {
  return Object.keys(s).sort();
}

describe("STRINGS_RO / STRINGS_EN — identical key sets (no missing translation)", () => {
  it("both bundles expose exactly the same set of keys", () => {
    expect(keysOf(STRINGS_EN)).toEqual(keysOf(STRINGS_RO));
  });

  it("every key's VALUE has the same JS type in both bundles (string vs function, record vs array)", () => {
    for (const key of keysOf(STRINGS_RO)) {
      const ro = (STRINGS_RO as unknown as Record<string, unknown>)[key];
      const en = (STRINGS_EN as unknown as Record<string, unknown>)[key];
      expect(typeof en, `key "${key}"`).toBe(typeof ro);
      expect(Array.isArray(en), `key "${key}"`).toBe(Array.isArray(ro));
    }
  });
});

describe("STRINGS_EN — a real translation, not a passthrough (spot-check)", () => {
  it("plain labels differ from RO and are non-empty", () => {
    const pairs: readonly [en: string, ro: string][] = [
      [STRINGS_EN.title, STRINGS_RO.title],
      [STRINGS_EN.won, STRINGS_RO.won],
      [STRINGS_EN.lost, STRINGS_RO.lost],
      [STRINGS_EN.restart, STRINGS_RO.restart],
      [STRINGS_EN.mapTitle, STRINGS_RO.mapTitle],
      [STRINGS_EN.warriorHpLabel, STRINGS_RO.warriorHpLabel],
      [STRINGS_EN.runWon, STRINGS_RO.runWon],
      [STRINGS_EN.runLost, STRINGS_RO.runLost],
      [STRINGS_EN.newRun, STRINGS_RO.newRun],
      [STRINGS_EN.levelUpTitle, STRINGS_RO.levelUpTitle],
      [STRINGS_EN.lootTitle, STRINGS_RO.lootTitle],
      [STRINGS_EN.lootSkip, STRINGS_RO.lootSkip],
      [STRINGS_EN.hintPrefix, STRINGS_RO.hintPrefix],
      [STRINGS_EN.localeSwitchNote, STRINGS_RO.localeSwitchNote],
    ];
    for (const [en, ro] of pairs) {
      expect(en.length).toBeGreaterThan(0);
      expect(en).not.toBe(ro);
    }
  });

  it("heroName (a folklore proper name) is IDENTICAL in both locales — never translated", () => {
    expect(STRINGS_EN.heroName).toBe(STRINGS_RO.heroName);
    expect(STRINGS_EN.heroName).toBe("Făt-Frumos");
  });

  it("languageCode is IDENTICAL in both bundles (a language CODE, not translated prose)", () => {
    expect(STRINGS_EN.languageCode).toEqual(STRINGS_RO.languageCode);
    expect(STRINGS_EN.languageCode).toEqual({ ro: "RO", en: "EN" });
  });

  it("actionLabel: Attack/Heal/Shield differ from Atacă/Vindecă/Scut", () => {
    expect(STRINGS_EN.actionLabel.attack).toBe("Attack");
    expect(STRINGS_EN.actionLabel.heal).toBe("Heal");
    expect(STRINGS_EN.actionLabel.shield).toBe("Shield");
    expect(STRINGS_RO.actionLabel.attack).toBe("Atacă");
    expect(STRINGS_RO.actionLabel.heal).toBe("Vindecă");
    expect(STRINGS_RO.actionLabel.shield).toBe("Scut");
  });

  it("legendLabel/statLabel/topicName/lifelineName every entry is non-empty, and differs from RO except loanwords ('Boss')", () => {
    const recordPairs: readonly [Record<string, string>, Record<string, string>][] = [
      [STRINGS_EN.legendLabel, STRINGS_RO.legendLabel],
      [STRINGS_EN.statLabel, STRINGS_RO.statLabel],
      [STRINGS_EN.topicName, STRINGS_RO.topicName],
      [STRINGS_EN.lifelineName, STRINGS_RO.lifelineName],
    ];
    const allowedIdentical = new Set(["boss", "fifty"]);
    for (const [en, ro] of recordPairs) {
      for (const key of Object.keys(ro)) {
        expect(en[key]?.length ?? 0).toBeGreaterThan(0);
        if (allowedIdentical.has(key)) continue;
        expect(en[key]).not.toBe(ro[key]);
      }
    }
  });

  it("zoneName: all 4 banners differ from RO, same length", () => {
    expect(STRINGS_EN.zoneName.length).toBe(STRINGS_RO.zoneName.length);
    for (let i = 0; i < STRINGS_RO.zoneName.length; i++) {
      expect(STRINGS_EN.zoneName[i]).not.toBe(STRINGS_RO.zoneName[i]);
    }
  });

  it("formatter fns produce different wording for the same inputs", () => {
    expect(STRINGS_EN.gradeReadout(2)).not.toBe(STRINGS_RO.gradeReadout(2));
    expect(STRINGS_EN.turnLabel(3)).not.toBe(STRINGS_RO.turnLabel(3));
    expect(STRINGS_EN.levelLabel(4)).not.toBe(STRINGS_RO.levelLabel(4));
    expect(STRINGS_EN.xpLabel(2, 5)).toBe("XP 2/5");
    expect(STRINGS_EN.runSummary(3, 10, 30)).not.toBe(STRINGS_RO.runSummary(3, 10, 30));
    expect(STRINGS_EN.masteryHudLabel(5)).not.toBe(STRINGS_RO.masteryHudLabel(5));
    expect(STRINGS_EN.lifelineLabel("hint", 2)).not.toBe(STRINGS_RO.lifelineLabel("hint", 2));
    expect(STRINGS_EN.masteryLine("addition", { correct: 12, attempts: 15 })).not.toBe(
      STRINGS_RO.masteryLine("addition", { correct: 12, attempts: 15 }),
    );
  });

  it("playerResultCue/enemyResultCue differ across every kind", () => {
    expect(STRINGS_EN.playerResultCue({ kind: "landed", action: "attack", amount: 5, blocked: 0 })).not.toBe(
      STRINGS_RO.playerResultCue({ kind: "landed", action: "attack", amount: 5, blocked: 0 }),
    );
    expect(STRINGS_EN.playerResultCue({ kind: "fizzle", action: "heal" })).not.toBe(
      STRINGS_RO.playerResultCue({ kind: "fizzle", action: "heal" }),
    );
    expect(STRINGS_EN.enemyResultCue({ kind: "enemy_hit", amount: 4, blocked: 2 }, "Zmeu pui")).not.toBe(
      STRINGS_RO.enemyResultCue({ kind: "enemy_hit", amount: 4, blocked: 2 }, "Zmeu pui"),
    );
    expect(STRINGS_EN.playerResultCue({ kind: "none" })).toBe("");
    expect(STRINGS_RO.playerResultCue({ kind: "none" })).toBe("");
  });

  it("the creature's telegraph and its guard read the same in both bundles' words (brief 43)", () => {
    expect(STRINGS_RO.intentLabel("strike", 7)).toBe("† 7 lovitură");
    expect(STRINGS_RO.intentLabel("heavy", 12)).toBe("★ 12 lovitură grea");
    expect(STRINGS_RO.intentLabel("guard", 6)).toBe("◆ 6 apărare");
    expect(STRINGS_EN.intentLabel("strike", 7)).toBe("† 7 hit");
    expect(STRINGS_EN.intentLabel("heavy", 12)).toBe("★ 12 heavy hit");
    expect(STRINGS_EN.intentLabel("guard", 6)).toBe("◆ 6 guard");
    expect(STRINGS_RO.enemyResultCue({ kind: "enemy_guard", block: 6 }, "Balaur")).toBe("Balaur se apără (◆ 6)");
    expect(STRINGS_EN.enemyResultCue({ kind: "enemy_guard", block: 6 }, "Balaur")).toBe("Balaur guards (◆ 6)");
    const intoBlock = { kind: "landed", action: "attack", amount: 2, blocked: 6 } as const;
    expect(STRINGS_RO.playerResultCue(intoBlock)).toBe("Lovitură! -2 (6 blocat)");
    expect(STRINGS_EN.playerResultCue(intoBlock)).toBe("Hit! -2 (6 blocked)");
  });

  it("bonusSummary/lifelineSummary differ when non-empty, both empty on an all-zero/undefined input", () => {
    expect(STRINGS_EN.bonusSummary({ atk: 2, block: 3 })).not.toBe(STRINGS_RO.bonusSummary({ atk: 2, block: 3 }));
    expect(STRINGS_EN.bonusSummary({})).toBe("");
    expect(STRINGS_RO.bonusSummary({})).toBe("");
    expect(STRINGS_EN.lifelineSummary({ kind: "hint", charges: 2 })).not.toBe(
      STRINGS_RO.lifelineSummary({ kind: "hint", charges: 2 }),
    );
    expect(STRINGS_EN.lifelineSummary(undefined)).toBe("");
    expect(STRINGS_RO.lifelineSummary(undefined)).toBe("");
  });
});

describe("getStrings — resolution + RO default", () => {
  it("'ro' -> STRINGS_RO, 'en' -> STRINGS_EN", () => {
    expect(getStrings("ro")).toBe(STRINGS_RO);
    expect(getStrings("en")).toBe(STRINGS_EN);
  });

  it("omitted -> STRINGS_RO (Romanian is the default)", () => {
    expect(getStrings()).toBe(STRINGS_RO);
    expect(getStrings(undefined)).toBe(STRINGS_RO);
  });
});

describe("charms (brief 44): rules and the count, inside the canvas font's glyph set", () => {
  // ASCII plus the comma-below Romanian letters; no em dash.
  const DRAWABLE = /^[\x20-\x7eĂăÂâÎîȘșȚț]*$/u;

  it("every charm rule reads as the brief set it, in both languages", () => {
    expect(STRINGS_RO.charmRule).toEqual({
      "fourth-double": "Al 4-lea răspuns bun: dublu",
      "first-strong": "Primul răspuns bun din luptă: +4",
      "mend-on-solve": "Fiecare răspuns bun: +1 PS",
      "shield-mends": "Scut reușit: și +2 PS",
      comeback: "După o greșeală, următorul bun: +4",
    });
    expect(STRINGS_EN.charmRule).toEqual({
      "fourth-double": "Every 4th right answer: double",
      "first-strong": "First right answer each fight: +4",
      "mend-on-solve": "Each right answer: +1 HP",
      "shield-mends": "Landed Shield: also +2 HP",
      comeback: "After a miss, the next right answer: +4",
    });
  });

  it("Ban de argint's count reads n/4", () => {
    expect(STRINGS_RO.fourthDoubleCount(3, 4)).toBe("Ban de argint 3/4");
    expect(STRINGS_EN.fourthDoubleCount(0, 4)).toBe("Silver Coin 0/4");
  });

  it("the rules, the count and the charm names draw with the font's own glyphs", () => {
    const texts = [
      ...Object.values(STRINGS_RO.charmRule),
      ...Object.values(STRINGS_EN.charmRule),
      STRINGS_RO.fourthDoubleCount(3, 4),
      STRINGS_EN.fourthDoubleCount(3, 4),
      ...CHARM_ITEMS.flatMap((i) => [i.name, i.nameEn]),
    ];
    for (const text of texts) expect(text).toMatch(DRAWABLE);
  });
});

describe("the class card (brief 45): text inside the canvas font's glyph set", () => {
  it("the title, the line and every button, star included", () => {
    for (const strings of [STRINGS_RO, STRINGS_EN]) {
      const texts = [
        strings.classTitle,
        strings.classLine,
        strings.classButton(3, true),
        strings.classButton(4, false),
      ];
      for (const text of texts) expect(text).toMatch(/^[\x20-\x7eĂăÂâÎîȘșȚț★]*$/u);
    }
    expect(STRINGS_RO.classButton(3, true)).toBe("Clasa III ★");
    expect(STRINGS_EN.classButton(1, false)).toBe("Class I");
  });
});
