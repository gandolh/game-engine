const ACTION_GLYPHS: Readonly<Record<string, string>> = {
  work: "⚒",
  eat: "\u{1F35E}",
  gift: "\u{1F381}",
  share: "\u{1F91D}",
  help: "\u{1F91B}",
  teach: "\u{1F4D6}",
  trade: "⚖",
  steal: "\u{1F455}",
  sabotage: "\u{1F4A5}",
  rumor: "\u{1F4AC}",
  attack: "⚔",
};

export function glyphForAction(action: string): string | null {
  return ACTION_GLYPHS[action] ?? null;
}

const OCCUPATION_GLYPHS: Readonly<Record<string, string>> = {
  "food-gatherer": "F",
  "material-gatherer": "M",
  crafter: "C",
  teacher: "T",
  caretaker: "K",
  "grave-digger": "⛏",
  medic: "+",
};

export function glyphForOccupation(occupation: string): string | null {
  return OCCUPATION_GLYPHS[occupation] ?? null;
}
