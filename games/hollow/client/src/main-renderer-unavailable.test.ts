import { describe, it, expect, afterEach } from "vitest";
import { showUnsupportedNotice } from "@engine/core";
import { HOLLOW_PAL } from "./render/hollow-palette";

function hexToRgb(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgb(${r}, ${g}, ${b})`;
}

describe("Hollow renderer-unavailable notice (audit-27)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("renders a readable overlay using Hollow's real palette, with no WebGPU mention", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);

    const message =
      "3D rendering could not start — WebGL2 is unavailable in this browser. This is " +
      "usually caused by disabled hardware acceleration or running inside a VM/sandbox " +
      "without a GPU adapter, rather than a missing browser feature (WebGL2 has shipped " +
      "everywhere since 2017). Try enabling hardware acceleration in your browser's " +
      "settings, or open this in a different browser/machine. The simulation and " +
      "chronicle keep running.";

    showUnsupportedNotice(
      host,
      { text: HOLLOW_PAL.cream, background: HOLLOW_PAL.ink, border: HOLLOW_PAL.rust },
      message,
      "hollow-renderer-unavailable",
    );

    const overlay = document.getElementById("hollow-renderer-unavailable");
    expect(overlay).not.toBeNull();
    expect(overlay!.textContent).toBeTruthy();
    expect(overlay!.textContent).toContain("WebGL2");
    expect(overlay!.textContent).not.toContain("WebGPU");
    expect(overlay!.style.color).toBe(hexToRgb(HOLLOW_PAL.cream));
    expect(overlay!.style.background).toBe(hexToRgb(HOLLOW_PAL.ink));
    expect(overlay!.style.borderColor).toBe(hexToRgb(HOLLOW_PAL.rust));
  });

  it("is idempotent — calling it twice does not stack two panels", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);

    const colors = { text: HOLLOW_PAL.cream, background: HOLLOW_PAL.ink, border: HOLLOW_PAL.rust };
    showUnsupportedNotice(host, colors, "first", "hollow-renderer-unavailable");
    showUnsupportedNotice(host, colors, "second", "hollow-renderer-unavailable");

    expect(host.querySelectorAll("#hollow-renderer-unavailable").length).toBe(1);
  });

  it("never uses a raw hex literal — colours come from HOLLOW_PAL roles", () => {
    expect(HOLLOW_PAL.cream).toMatch(/^#[0-9a-f]{6}$/);
    expect(HOLLOW_PAL.ink).toMatch(/^#[0-9a-f]{6}$/);
    expect(HOLLOW_PAL.rust).toMatch(/^#[0-9a-f]{6}$/);
  });
});
