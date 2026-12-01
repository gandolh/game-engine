import { DebugOverlay, profileRequested } from "@engine/core";
import { benchRequested } from "./bench";

export let debugOverlay: DebugOverlay | undefined;

export function initDebugOverlay(parent: HTMLElement): void {
  if (!import.meta.env.DEV && !profileRequested() && !benchRequested()) return;
  debugOverlay = new DebugOverlay(parent, { corner: "bottom-right" });
}
