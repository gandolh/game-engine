import { describe, expect, it } from "vitest";
import { panelStart } from "./panel-start";

describe("panelStart", () => {
  it("gives a whole pixel for an odd space and leaves an even one alone", () => {
    expect(panelStart((801 - 262) / 2)).toBe(270);
    expect(panelStart((800 - 262) / 2)).toBe(269);
  });

  it("stays inside the edge a panel may not cross, and goes off it where none is given", () => {
    expect(panelStart((640 - 756) / 2, 0)).toBe(0);
    expect(panelStart((300 - 400) / 2, 8)).toBe(8);
    expect(panelStart(-12.4)).toBe(-12);
  });
});
