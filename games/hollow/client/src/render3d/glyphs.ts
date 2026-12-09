const ACTION_ICONS: Readonly<Record<string, string>> = {
  work: "tools",
  eat: "bread",
  gift: "gift",
  share: "people",
  help: "hand",
  teach: "book",
  trade: "scales",
  steal: "mask",
  sabotage: "burst",
  rumor: "speech",
  attack: "swords",
};

export function glyphForAction(action: string): string | null {
  return ACTION_ICONS[action] ?? null;
}

export type OccupationCue =
  { readonly kind: "letter"; readonly letter: string } | { readonly kind: "icon"; readonly icon: string };

const OCCUPATION_CUES: Readonly<Record<string, OccupationCue>> = {
  "food-gatherer": { kind: "letter", letter: "F" },
  "material-gatherer": { kind: "letter", letter: "M" },
  crafter: { kind: "letter", letter: "C" },
  teacher: { kind: "letter", letter: "T" },
  caretaker: { kind: "letter", letter: "K" },
  "grave-digger": { kind: "icon", icon: "spade" },
  medic: { kind: "letter", letter: "+" },
};

export function glyphForOccupation(occupation: string): OccupationCue | null {
  return OCCUPATION_CUES[occupation] ?? null;
}

export const OVERLAY_ICON_NAMES: readonly string[] = [
  ...new Set([
    ...Object.values(ACTION_ICONS),
    ...Object.values(OCCUPATION_CUES).flatMap((cue) => (cue.kind === "icon" ? [cue.icon] : [])),
  ]),
];
