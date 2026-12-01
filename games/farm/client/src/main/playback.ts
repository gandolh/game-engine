import type { PlaybackActions } from "../ui/canvas/playback-controls";
import type { SimClient } from "../net/sim-client";

let _client: SimClient | null = null;

export const playbackState: { paused: boolean; speed: number } = { paused: false, speed: 1 };

export interface PlaybackHandlers {
  applyPaused: (next: boolean) => void;
  applySpeed: (next: number) => void;
  doStep: () => void;
  doSkipToHighlight: () => void;
}

export function wirePlayback(client: SimClient): {
  actions: PlaybackActions;
  handlers: PlaybackHandlers;
} {
  _client = client;
  function applyPaused(next: boolean): void {
    playbackState.paused = next;
    client.setPaused(next);
  }
  function applySpeed(next: number): void {
    playbackState.speed = next;
    client.setSpeed(next);
  }
  function doStep(): void {
    if (!playbackState.paused) return;
    client.step();
  }
  function doSkipToHighlight(): void {
    client.skipToHighlight();
  }

  const handlers: PlaybackHandlers = { applyPaused, applySpeed, doStep, doSkipToHighlight };

  const actions: PlaybackActions = {
    togglePause: () => applyPaused(!playbackState.paused),
    setSpeed: (n: number) => applySpeed(n),
    step: () => doStep(),
    skipToHighlight: () => doSkipToHighlight(),
  };

  return { actions, handlers };
}

export function registerHotkeys(handlers: PlaybackHandlers): void {
  const { applyPaused, doStep, doSkipToHighlight } = handlers;
  window.addEventListener("keydown", (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    const tag = target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable) {
      return;
    }

    if (_client !== null && !_client.owner) return;
    switch (e.key) {
      case "p":
      case "P":
        e.preventDefault();
        applyPaused(!playbackState.paused);
        break;
      case ".":
        doStep();
        break;
      case "h":
      case "H":
        e.preventDefault();
        doSkipToHighlight();
        break;
      default:
        break;
    }
  });
}
