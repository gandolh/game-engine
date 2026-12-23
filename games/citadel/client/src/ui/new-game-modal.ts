import { CITADEL_PAL as EDG } from "../render/citadel-palette";
import { panel, box, label, button } from "@engine/ui";
import type { ContainerNode } from "@engine/ui";

export type GameMode = "cozy" | "challenge";

interface ModeDef {
  readonly mode: GameMode;
  readonly button: string;
  readonly lines: readonly string[];
}

const MODES: readonly ModeDef[] = [
  {
    mode: "cozy",
    button: "Cozy",
    lines: [
      "The town is already running.",
      "Setbacks pass. Fires burn out, the sick recover,",
      "raiders take a little and leave. Nothing is lost.",
    ],
  },
  {
    mode: "challenge",
    button: "Challenge",
    lines: [
      "An empty valley, and no grace period.",
      "Fire razes what it takes, plague kills, and a raid",
      "can sack your keep. Survive, or be sacked.",
    ],
  },
];

const RULESET_NAMES: Record<GameMode, string> = { cozy: "Cozy", challenge: "Challenge" };

export interface KeptTown {
  readonly day: number;
  readonly mode: GameMode;
  readonly onContinue: () => void;
}

export interface LostTown {
  readonly keepSacked: boolean;
  readonly day: number;
  readonly onStartAgain: () => void;
}

export interface NewGameModalConfig {
  readonly onChoose: (mode: GameMode) => void;
  readonly keptTown?: KeptTown | null;
}

export class NewGameModal {
  readonly root: ContainerNode;

  /** While a town loads, the buttons do nothing. */
  loading = false;

  private open: boolean;
  private view: "start" | "lost" = "start";
  private keptTown: KeptTown | null;
  private readonly cfg: NewGameModalConfig;

  constructor(cfg: NewGameModalConfig, opts: { readonly openAtStart: boolean }) {
    this.cfg = cfg;
    this.keptTown = cfg.keptTown ?? null;
    this.open = opts.openAtStart;
    this.root = panel({ direction: "column", align: "stretch" }, []);
    this.layOutStart();
  }

  isOpen(): boolean {
    return this.open;
  }

  close(): void {
    this.open = false;
  }

  choose(mode: GameMode): void {
    if (!this.accepts("start")) return;
    this.open = false;
    this.cfg.onChoose(mode);
  }

  dropKeptTown(): void {
    this.keptTown = null;
    if (this.view === "start") this.layOutStart();
  }

  showLost(town: LostTown): void {
    this.view = "lost";
    this.open = true;
    this.root.children = [
      box({ direction: "column", gap: 14, align: "start" }, [
        label(town.keepSacked ? "The keep is sacked" : "The town has died out", { color: EDG.gold }),
        label(`Your town stood until day ${town.day}.`, { muted: true }),
        button("Start again", {
          onActivate: () => {
            if (this.accepts("lost")) town.onStartAgain();
          },
        }),
      ]),
    ];
  }

  // A button that has left the dialog can still hold the keyboard's focus.
  private accepts(view: "start" | "lost"): boolean {
    return this.open && !this.loading && this.view === view;
  }

  private layOutStart(): void {
    const rulesets = MODES.map((m) => choice(m.button, () => this.choose(m.mode), m.lines));
    const founding = [
      label("Found your settlement", { color: EDG.gold }),
      label("Choose a ruleset. It holds for the whole game.", { muted: true }),
      box({ direction: "column", gap: 14, align: "stretch" }, rulesets),
    ];
    if (this.keptTown === null) {
      this.root.layout.gap = 14;
      this.root.children = founding;
      return;
    }
    this.root.layout.gap = 4;
    this.root.children = [
      this.keptSection(this.keptTown),
      box({ direction: "column", gap: 14, align: "stretch" }, founding),
    ];
  }

  private keptSection(town: KeptTown): ContainerNode {
    const text = `Day ${town.day}, ${RULESET_NAMES[town.mode]}. Founding a new town replaces it.`;
    return box({ direction: "column", gap: 8, align: "stretch" }, [
      label("Your last town", { color: EDG.gold }),
      box({ direction: "column", gap: 0, align: "stretch" }, [
        choice("Continue", () => this.continueTown(town), [text]),
      ]),
    ]);
  }

  private continueTown(town: KeptTown): void {
    if (this.accepts("start") && this.keptTown === town) town.onContinue();
  }
}

function choice(name: string, onActivate: () => void, lines: readonly string[]): ContainerNode {
  return box({ direction: "column", gap: 6, align: "start" }, [
    button(name, { onActivate }),
    ...lines.map((line) => label(line, { muted: true })),
  ]);
}
