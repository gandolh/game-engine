import { afterEach, describe, expect, it, vi } from "vitest";
import { createConnectionBanner } from "./connection-banner";

function openBanner() {
  const startAgain = vi.fn();
  const goHome = vi.fn();
  const banner = createConnectionBanner(document.body, { startAgain, goHome });
  const bar = document.querySelector<HTMLElement>("[role=status]")!;
  const button = (): HTMLButtonElement | null => bar.querySelector("button:not([hidden])");
  return { banner, bar, button, startAgain, goHome };
}

describe("the connection banner", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it("shows only while the connection is lost, and has no button then", () => {
    const { banner, bar, button } = openBanner();
    expect(bar.hidden).toBe(true);
    banner.show({ kind: "lost" });
    expect(bar.hidden).toBe(false);
    expect(bar.textContent).toBe("Connection lost. Trying again…");
    expect(button()).toBeNull();
    banner.show({ kind: "live" });
    expect(bar.hidden).toBe(true);
  });

  it("offers the same seed again when the run is gone, with the button under the keyboard", () => {
    const { banner, bar, button, startAgain, goHome } = openBanner();
    banner.show({ kind: "lost" });
    banner.show({ kind: "gone" });
    expect(bar.textContent).toContain("This run has ended on the server.");
    expect(document.activeElement).toBe(button());
    button()!.click();
    expect(startAgain).toHaveBeenCalledTimes(1);
    expect(goHome).not.toHaveBeenCalled();
  });

  it("shows why a run was refused, with the way home", () => {
    const { banner, bar, button, startAgain, goHome } = openBanner();
    banner.show({ kind: "refused", reason: "The run didn't start: no room" });
    expect(bar.textContent).toContain("The run didn't start: no room");
    button()!.click();
    expect(goHome).toHaveBeenCalledTimes(1);
    expect(startAgain).not.toHaveBeenCalled();
  });
});
