/**
 * The loading screen's end (corpus brief 34). The loading screen and the game each draw from their own
 * `requestAnimationFrame` loop, and the game's loop used to start on connect, so for the seconds the static layer
 * took to arrive it drew the islands' buildings, fences and trees on bare water over the loading screen.
 *
 * Now the game's render loop starts on the first static-layer bake and not before, and the loading screen ends in
 * the same call, so no frame shows the world without its ground and no frame is drawn by both loops. The bake and
 * the loop can be ready in either order; a later bake (a season change) changes nothing here.
 */
export interface LoadingHandover {
  /** The game's render loop exists; `start` starts it. */
  loopReady(start: () => void): void;
  /** A static layer has been baked. */
  baked(): void;
}

/** `endLoading` stops the loading screen; it runs once, just before the game's loop starts. */
export function createLoadingHandover(endLoading: () => void): LoadingHandover {
  let start: (() => void) | null = null;
  let hasBaked = false;
  let done = false;
  const handOver = (): void => {
    if (done || !hasBaked || start === null) return;
    done = true;
    endLoading();
    start();
  };
  return {
    loopReady(s) {
      start = s;
      handOver();
    },
    baked() {
      hasBaked = true;
      handOver();
    },
  };
}
