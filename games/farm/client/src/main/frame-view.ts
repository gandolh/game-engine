/**
 * The canvas's CSS size and page position, read once at the start of an animation frame.
 *
 * Reading `clientWidth` or `getBoundingClientRect()` after the frame has written to the page (the
 * accessibility mirror, juice's popups, the seed input) makes the browser lay the page out again on the
 * spot. So a frame reads here first and hands this object to everything that used to read the canvas
 * (brief 66). Pointer and keyboard handlers run outside the frame and keep their own reads.
 */
export interface CanvasCssSize {
  readonly clientWidth: number;
  readonly clientHeight: number;
}

export interface FrameView extends CanvasCssSize {
  readonly left: number;
  readonly top: number;
}

/** Read before anything in the frame writes to the page. */
export function readFrameView(canvas: HTMLCanvasElement): FrameView {
  const rect = canvas.getBoundingClientRect();
  return { clientWidth: canvas.clientWidth, clientHeight: canvas.clientHeight, left: rect.left, top: rect.top };
}
