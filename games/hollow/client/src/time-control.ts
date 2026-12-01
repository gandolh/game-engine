export const SPEED_OPTIONS = [1, 2, 4, 8] as const;
export type SpeedMultiplier = (typeof SPEED_OPTIONS)[number];

export function isSpeedMultiplier(n: number): n is SpeedMultiplier {
  return (SPEED_OPTIONS as readonly number[]).includes(n);
}

export function normalizeSpeedMultiplier(n: number): SpeedMultiplier {
  if (isSpeedMultiplier(n)) return n;
  let best: SpeedMultiplier = SPEED_OPTIONS[0];
  let bestDist = Infinity;
  for (const opt of SPEED_OPTIONS) {
    const d = Math.abs(opt - n);
    if (d < bestDist) {
      bestDist = d;
      best = opt;
    }
  }
  return best;
}

export function nextSpeed(current: SpeedMultiplier): SpeedMultiplier {
  const idx = SPEED_OPTIONS.indexOf(current);
  const next = SPEED_OPTIONS[idx + 1];
  return next ?? current;
}
