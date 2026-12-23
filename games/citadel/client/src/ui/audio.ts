import { AudioEngine, type SoundSpec } from "@engine/core/audio";
import { createPanelPrefs, safeLocalStorage, type PanelPrefs } from "@engine/ui";
import { toneOf } from "./toast";

const SOUND_ALARM = "citadel.alarm";
const SOUND_CHIME = "citadel.chime";
const SOUND_TICK = "citadel.tick";

export interface AudioPlayer {
  register(id: string, spec: SoundSpec): void;
  play(id: string, opts?: { gain?: number; pitch?: number }): boolean;
  unlock(): Promise<void>;
  readonly unlocked: boolean;
  volume: number;
  muted: boolean;
}

const SOUND_PREFS_KEY = "citadel.sound.v1";

export class CitadelAudio {
  private readonly engine: AudioPlayer;
  private readonly prefs: PanelPrefs<"soundOff">;

  constructor(engine: AudioPlayer = new AudioEngine()) {
    this.engine = engine;
    this.prefs = createPanelPrefs({ storageKey: SOUND_PREFS_KEY, ids: ["soundOff"], storage: safeLocalStorage() });
    this.engine.muted = this.prefs.isOpen("soundOff");

    this.engine.register(SOUND_ALARM, {
      kind: "synth",
      osc: "square",
      freq: 660,
      durationMs: 260,
      gain: 0.55,
      sweepToFreq: 220,
    });

    this.engine.register(SOUND_CHIME, {
      kind: "synth",
      osc: "triangle",
      freq: 523,
      durationMs: 300,
      gain: 0.5,
      arpeggio: [523, 659, 784],
    });

    this.engine.register(SOUND_TICK, {
      kind: "synth",
      osc: "sine",
      freq: 392,
      durationMs: 90,
      gain: 0.3,
    });
  }

  unlock(): Promise<void> {
    return this.engine.unlock();
  }

  get muted(): boolean {
    return this.engine.muted;
  }

  set muted(m: boolean) {
    this.engine.muted = m;
    this.prefs.setOpen("soundOff", m);
  }

  onEvent(msg: string): void {
    const tone = toneOf(msg);
    if (tone === "danger") {
      this.engine.play(SOUND_ALARM);
    } else if (tone === "good") {
      this.engine.play(SOUND_CHIME);
    } else {
      this.engine.play(SOUND_TICK);
    }
  }
}
