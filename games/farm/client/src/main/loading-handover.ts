export interface LoadingHandover {
  loopReady(start: () => void): void;
  baked(): void;
}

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
