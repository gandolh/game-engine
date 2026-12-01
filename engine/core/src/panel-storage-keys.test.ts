import { describe, it, expect } from "vitest";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(HERE, "..", "..", "..");

const PINNED: ReadonlyArray<{ game: string; file: string; key: string }> = [
  { game: "Farm", file: "games/farm/client/src/main/panels.ts", key: "farm.ui.panels.v1" },
  { game: "Citadel", file: "games/citadel/client/src/main/hud-panels.ts", key: "citadel.ui.panels.v1" },
];

const UI_BEHAVIOUR_TEST = "engine/ui/src/state/panel-prefs.production.test.ts";

describe("panel-prefs production storage keys", () => {
  for (const { game, file, key } of PINNED) {
    it(`${game} still stores its panel layout under "${key}"`, () => {
      const abs = join(REPO_ROOT, file);
      expect(
        statSync(abs, { throwIfNoEntry: false })?.isFile() === true,
        `${file} does not exist. If that module moved, update this guard's path — do not delete ` +
          `the assertion; it is what stops a storage-key rename from silently discarding every ` +
          `player's saved panel layout.`,
      ).toBe(true);

      const src = readFileSync(abs, "utf8");
      expect(
        src.includes(`"${key}"`),
        `${file} no longer contains the literal "${key}".\n` +
          `Changing a panel-prefs storage key is a player-visible data migration: every saved ` +
          `layout lives under the old key and silently reads as "nothing saved" under a new one.\n` +
          `If the rename is deliberate, update this guard AND the matching constant in ` +
          `${UI_BEHAVIOUR_TEST}, and say in the commit what happens to existing layouts.`,
      ).toBe(true);
    });
  }

  it("the @engine/ui behavioural half still exists and names both keys", () => {
    const abs = join(REPO_ROOT, UI_BEHAVIOUR_TEST);
    expect(
      statSync(abs, { throwIfNoEntry: false })?.isFile() === true,
      `${UI_BEHAVIOUR_TEST} is missing. This guard only pins key SPELLINGS; that file is what ` +
        `proves a pre-promotion saved layout still restores. Losing it silently drops the ` +
        `behavioural coverage.`,
    ).toBe(true);

    const src = readFileSync(abs, "utf8");
    for (const { key } of PINNED) {
      expect(
        src.includes(`"${key}"`),
        `${UI_BEHAVIOUR_TEST} no longer references "${key}", so the two halves have drifted.`,
      ).toBe(true);
    }
  });
});
