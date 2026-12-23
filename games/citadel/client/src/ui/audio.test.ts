import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { CitadelAudio, type AudioPlayer } from "./audio";
import type { SoundSpec } from "@engine/core/audio";

class FakePlayer implements AudioPlayer {
  readonly registered = new Map<string, SoundSpec>();
  readonly played: string[] = [];
  muted = false;
  volume = 1;
  unlocked = false;

  register(id: string, spec: SoundSpec): void {
    this.registered.set(id, spec);
  }

  play(id: string): boolean {
    if (this.muted) return false;
    this.played.push(id);
    return true;
  }

  async unlock(): Promise<void> {
    this.unlocked = true;
  }
}

beforeEach(() => {
  localStorage.clear();
});

describe("CitadelAudio — event -> sound dispatch (via toneOf)", () => {
  let fake: FakePlayer;
  let audio: CitadelAudio;

  beforeEach(() => {
    fake = new FakePlayer();
    audio = new CitadelAudio(fake);
  });

  it("registers exactly 3 sounds up front", () => {
    expect(fake.registered.size).toBe(3);
  });

  it("danger tone (fire/raid/disease/…) -> alarm pulse", () => {
    audio.onEvent("A fire breaks out at the smithy!");
    expect(fake.played).toEqual(["citadel.alarm"]);
  });

  it("good tone (promoted/harvest/trade/…) -> chime", () => {
    audio.onEvent("The granary was completed.");
    expect(fake.played).toEqual(["citadel.chime"]);
  });

  it("warn tone (shortage/unrest/…) -> soft tick", () => {
    audio.onEvent("Food shortage looms in the north quarter.");
    expect(fake.played).toEqual(["citadel.tick"]);
  });

  it("info tone (uncategorised) -> soft tick", () => {
    audio.onEvent("The council meets today.");
    expect(fake.played).toEqual(["citadel.tick"]);
  });

  it("muted engine plays nothing", () => {
    fake.muted = true;
    audio.muted = true;
    audio.onEvent("A fire breaks out at the smithy!");
    expect(fake.played).toEqual([]);
  });

  it("unlock() delegates to the underlying engine", async () => {
    expect(fake.unlocked).toBe(false);
    await audio.unlock();
    expect(fake.unlocked).toBe(true);
  });
});

describe("CitadelAudio — sound off is remembered", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("starts muted after muted = true, and plays nothing", () => {
    new CitadelAudio(new FakePlayer()).muted = true;
    const fake = new FakePlayer();
    const next = new CitadelAudio(fake);
    next.onEvent("The council meets today.");
    expect(next.muted).toBe(true);
    expect(fake.played).toEqual([]);
  });

  it("starts with sound after muted = false", () => {
    const first = new CitadelAudio(new FakePlayer());
    first.muted = true;
    first.muted = false;
    expect(new CitadelAudio(new FakePlayer()).muted).toBe(false);
  });

  it("stores the choice under citadel.sound.v1 as soundOff", () => {
    new CitadelAudio(new FakePlayer()).muted = true;
    expect(localStorage.getItem("citadel.sound.v1")).toBe('{"soundOff":true}');
  });

  it("starts with sound when the stored value isn't JSON, and can still be muted", () => {
    localStorage.setItem("citadel.sound.v1", "{soundOff");
    const audio = new CitadelAudio(new FakePlayer());
    expect(audio.muted).toBe(false);
    audio.muted = true;
    expect(audio.muted).toBe(true);
  });

  it("still mutes when the storage refuses the write", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    const fake = new FakePlayer();
    const audio = new CitadelAudio(fake);
    audio.muted = true;
    audio.onEvent("The council meets today.");
    expect(audio.muted).toBe(true);
    expect(fake.played).toEqual([]);
  });
});
