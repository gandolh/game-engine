import { describe, it, expect } from "vitest";
import { ICONS } from "@engine/ui/icon";
import { glyphForAction, glyphForOccupation, OVERLAY_ICON_NAMES } from "./glyphs";

const SOCIAL_VERBS = ["gift", "share", "help", "teach", "trade", "steal", "sabotage", "rumor", "attack"] as const;
const JOB_ROLES = [
  "food-gatherer",
  "material-gatherer",
  "crafter",
  "teacher",
  "caretaker",
  "grave-digger",
  "medic",
] as const;
const EMOJI = /\p{Extended_Pictographic}/u;

describe("glyphForAction", () => {
  it("draws nothing for idle/walk (the uncluttered default)", () => {
    expect(glyphForAction("idle")).toBeNull();
    expect(glyphForAction("walk")).toBeNull();
  });

  it("names a distinct built-in icon for work/eat and every social verb", () => {
    const notable = ["work", "eat", ...SOCIAL_VERBS];
    const names = notable.map((a) => glyphForAction(a));
    for (const [i, name] of names.entries()) {
      expect(name, notable[i]).not.toBeNull();
      expect(ICONS[name ?? ""], `${notable[i]} -> ${name}`).toBeDefined();
      expect(name ?? "").not.toMatch(EMOJI);
    }
    expect(new Set(names).size).toBe(names.length);
  });

  it("eats with the bread icon and works with the tools icon", () => {
    expect(glyphForAction("eat")).toBe("bread");
    expect(glyphForAction("work")).toBe("tools");
  });

  it("falls back to null for an unrecognized action label", () => {
    expect(glyphForAction("not-a-real-action")).toBeNull();
    expect(glyphForAction("")).toBeNull();
  });

  it("is pure — repeated calls return the same result", () => {
    expect(glyphForAction("gift")).toBe(glyphForAction("gift"));
  });
});

describe("glyphForOccupation", () => {
  it("draws nothing for unassigned (no job yet)", () => {
    expect(glyphForOccupation("unassigned")).toBeNull();
  });

  it("gives every real job role a distinct cue, none of them an emoji", () => {
    const cues = JOB_ROLES.map((r) => glyphForOccupation(r));
    const keys: string[] = [];
    for (const [i, cue] of cues.entries()) {
      expect(cue, JOB_ROLES[i]).not.toBeNull();
      if (cue?.kind === "letter") {
        expect(cue.letter).toHaveLength(1);
        expect(cue.letter).not.toMatch(EMOJI);
        keys.push(`letter:${cue.letter}`);
      } else if (cue?.kind === "icon") {
        expect(ICONS[cue.icon], `${JOB_ROLES[i]} -> ${cue.icon}`).toBeDefined();
        keys.push(`icon:${cue.icon}`);
      }
    }
    expect(new Set(keys).size).toBe(JOB_ROLES.length);
  });

  it("falls back to null for an unrecognized occupation label", () => {
    expect(glyphForOccupation("not-a-real-role")).toBeNull();
    expect(glyphForOccupation("")).toBeNull();
  });

  it("is pure — repeated calls return the same result", () => {
    expect(glyphForOccupation("crafter")).toEqual(glyphForOccupation("crafter"));
  });

  it("gives the two hollow-15 care roles a spade icon and a cross", () => {
    expect(glyphForOccupation("grave-digger")).toEqual({ kind: "icon", icon: "spade" });
    expect(glyphForOccupation("medic")).toEqual({ kind: "letter", letter: "+" });
  });
});

describe("OVERLAY_ICON_NAMES", () => {
  it("lists every icon an action or a job can name, each once", () => {
    const named = new Set<string>();
    for (const action of ["work", "eat", ...SOCIAL_VERBS]) {
      const name = glyphForAction(action);
      if (name) named.add(name);
    }
    for (const role of JOB_ROLES) {
      const cue = glyphForOccupation(role);
      if (cue?.kind === "icon") named.add(cue.icon);
    }
    expect([...OVERLAY_ICON_NAMES].sort()).toEqual([...named].sort());
  });
});
