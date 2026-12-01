const AMP_A = 0.4;
const AMP_B = 0.35;
const AMP_C = 0.25;

export function groundHeightAt(gx: number, gy: number): number {
  const a = Math.sin(gx * 0.15) * AMP_A;
  const b = Math.sin(gy * 0.13 + 1.7) * AMP_B;
  const c = Math.sin((gx + gy) * 0.07) * AMP_C;
  return a + b + c;
}

export const GROUND_HEIGHT_MAX_MAGNITUDE = AMP_A + AMP_B + AMP_C;
