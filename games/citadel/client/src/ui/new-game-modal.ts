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

export interface NewGameModalConfig {
  readonly onChoose: (mode: GameMode) => void;
}

export class NewGameModal {
  readonly root: ContainerNode;

  private open: boolean;
  private readonly cfg: NewGameModalConfig;

  constructor(cfg: NewGameModalConfig, opts: { readonly openAtStart: boolean }) {
    this.cfg = cfg;
    this.open = opts.openAtStart;

    const columns = MODES.map((m) =>
      box({ direction: "column", gap: 6, align: "start" }, [
        button(m.button, { onActivate: () => this.choose(m.mode) }),
        ...m.lines.map((line) => label(line, { muted: true })),
      ]),
    );

    this.root = panel({ direction: "column", gap: 14, align: "stretch" }, [
      label("Found your settlement", { color: EDG.gold }),
      label("Choose a ruleset. It holds for the whole game.", { muted: true }),
      box({ direction: "column", gap: 14, align: "stretch" }, columns),
    ]);
  }

  isOpen(): boolean {
    return this.open;
  }

  close(): void {
    this.open = false;
  }

  choose(mode: GameMode): void {
    if (!this.open) return;
    this.open = false;
    this.cfg.onChoose(mode);
  }
}
