import { box, gable, translate, merge, windowPane } from "../geometry";
import type { MeshModel } from "../types";

export function house(): MeshModel {
  const body = translate(box([1.6, 1.6, 1.0], "plaster"), [0.2, 0.2, 0]);
  const roof = translate(gable([1.9, 1.9, 0.65], "x", "tile"), [0.05, 0.05, 1.0]);
  const winE = windowPane("x", 1.8, 0.55, 0.85, 0.35, 0.65, "window");
  const winS = windowPane("y", 1.8, 0.95, 1.25, 0.35, 0.65, "window");
  return { name: "bld/house", footprintW: 2, footprintD: 2, heightTiles: 1, mesh: merge(body, roof, winE, winS) };
}

export function healer(): MeshModel {
  const body = translate(box([1.6, 1.6, 2.7], "plaster"), [0.2, 0.2, 0]);
  const roof = translate(gable([1.9, 1.9, 0.9], "x", "greenroof"), [0.05, 0.05, 2.7]);
  const crossV = translate(box([0.09, 0.09, 0.5], "signal"), [0.955, 0.95, 3.6]);
  const crossH = translate(box([0.34, 0.09, 0.1], "signal"), [0.83, 0.95, 3.85]);
  const winE1 = windowPane("x", 1.8, 0.55, 0.85, 0.4, 0.75, "window");
  const winS1 = windowPane("y", 1.8, 0.95, 1.25, 0.4, 0.75, "window");
  const winE2 = windowPane("x", 1.8, 0.55, 0.85, 1.6, 1.95, "window");
  const winS2 = windowPane("y", 1.8, 0.95, 1.25, 1.6, 1.95, "window");
  return {
    name: "bld/healer",
    footprintW: 2,
    footprintD: 2,
    heightTiles: 2,
    mesh: merge(body, roof, crossV, crossH, winE1, winS1, winE2, winS2),
  };
}
