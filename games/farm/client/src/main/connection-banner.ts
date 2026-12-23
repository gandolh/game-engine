import { EDG } from "@engine/core/render";
import type { ConnectionState } from "../net/sim-client";

export interface ConnectionBannerActions {
  startAgain(): void;
  goHome(): void;
}

export interface ConnectionBanner {
  show(state: ConnectionState): void;
}

export function createConnectionBanner(parent: HTMLElement, actions: ConnectionBannerActions): ConnectionBanner {
  const words = document.createElement("span");
  const button = document.createElement("button");
  button.type = "button";
  button.style.cssText = [
    "pointer-events: auto",
    "margin-left: 16px",
    "padding: 4px 12px",
    "font: inherit",
    "cursor: pointer",
    `color: ${EDG.ink}`,
    `background: ${EDG.cream}`,
    `border: 1px solid ${EDG.black}`,
    "border-radius: 4px",
  ].join(";");

  const bar = document.createElement("div");
  bar.setAttribute("role", "status");
  bar.style.cssText = [
    "position: fixed",
    "top: 0",
    "left: 0",
    "right: 0",
    "z-index: 10000",
    "padding: 10px 16px",
    "text-align: center",
    "font: bold 14px/1.4 ui-monospace, monospace",
    `color: ${EDG.white}`,
    `background: ${EDG.crimson}`,
    `border-bottom: 1px solid ${EDG.black}`,
    "pointer-events: none",
  ].join(";");
  bar.hidden = true;
  bar.append(words, button);
  parent.appendChild(bar);

  function say(text: string, label?: string, act?: () => void): void {
    words.textContent = text;
    button.hidden = label === undefined;
    button.textContent = label ?? "";
    button.onclick = act ?? null;
    bar.hidden = false;
    if (!button.hidden) button.focus({ preventScroll: true });
  }

  return {
    show(state) {
      if (state.kind === "lost") say("Connection lost. Trying again…");
      else if (state.kind === "gone")
        say("This run has ended on the server.", "Start this seed again", actions.startAgain);
      else if (state.kind === "refused") say(state.reason, "Back to the home screen", actions.goHome);
      else bar.hidden = true;
    },
  };
}
