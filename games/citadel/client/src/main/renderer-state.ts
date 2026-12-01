import type { Camera2D, RendererLike } from "@engine/core";
import type { IsoProjection } from "../render/iso";

export let camera: Camera2D;
export let renderer: RendererLike;
export let iso: IsoProjection;
export let inputReady = false;

export function setRendererState(created: { renderer: RendererLike; camera: Camera2D; iso: IsoProjection }): void {
  renderer = created.renderer;
  camera = created.camera;
  iso = created.iso;
  inputReady = true;
}
