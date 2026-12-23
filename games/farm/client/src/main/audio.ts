import { AudioEngine, type SoundSpec } from "@engine/core/audio";
import { createPanelPrefs, safeLocalStorage, type PanelPrefs } from "@engine/ui";
import type { SnapshotEvent } from "@farm/sim-core/snapshot";
import { GOLD_TRADE_RE, isVictoryEvent, isMisfortuneEvent, type JuiceAudioSink } from "./juice";

const SOUND_COIN = "farm.coin";
const SOUND_VICTORY = "farm.victory";
const SOUND_MISFORTUNE = "farm.misfortune";

export interface AudioPlayer {
  register(id: string, spec: SoundSpec): void;
  play(id: string, opts?: { gain?: number; pitch?: number }): boolean;
  unlock(): Promise<void>;
  readonly unlocked: boolean;
  volume: number;
  muted: boolean;
}

const SOUND_PREFS_KEY = "farm.sound.v1";

export class FarmAudio implements JuiceAudioSink {
  private readonly engine: AudioPlayer;
  private readonly prefs: PanelPrefs<"soundOff">;

  constructor(engine: AudioPlayer = new AudioEngine()) {
    this.engine = engine;
    this.prefs = createPanelPrefs({ storageKey: SOUND_PREFS_KEY, ids: ["soundOff"], storage: safeLocalStorage() });
    this.engine.muted = this.prefs.isOpen("soundOff");

    this.engine.register(SOUND_COIN, {
      kind: "synth",
      osc: "square",
      freq: 880,
      durationMs: 90,
      gain: 0.5,
      sweepToFreq: 1320,
    });

    this.engine.register(SOUND_VICTORY, {
      kind: "synth",
      osc: "triangle",
      freq: 440,
      durationMs: 360,
      gain: 0.6,
      arpeggio: [440, 554, 659, 880],
    });

    this.engine.register(SOUND_MISFORTUNE, {
      kind: "synth",
      osc: "sawtooth",
      freq: 110,
      durationMs: 320,
      gain: 0.35,
      sweepToFreq: 70,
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

  onEvent(ev: SnapshotEvent): void {
    const t = ev.text;

    if (GOLD_TRADE_RE.test(t)) {
      this.engine.play(SOUND_COIN);
      return;
    }
    if (isVictoryEvent(t)) {
      this.engine.play(SOUND_VICTORY);
      return;
    }
    if (isMisfortuneEvent(t)) {
      this.engine.play(SOUND_MISFORTUNE);
      return;
    }
  }
}
