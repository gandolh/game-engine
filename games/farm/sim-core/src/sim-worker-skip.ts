export function shouldStopSkip(
  prevSeq: number,
  eventsSeq: number,
  recent: readonly { drama: number }[],
  threshold: number,
): boolean {
  if (eventsSeq <= prevSeq) return false;
  return recent.slice(prevSeq - eventsSeq).some((e) => e.drama >= threshold);
}

export const SKIP_MAX_DAYS = 30;
