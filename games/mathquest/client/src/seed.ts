const MAX_SEED = 4294967295;

export function pickSeed(search: string, draw: () => number): number {
  const params = new URLSearchParams(search);
  if (params.has("bench")) return 1;
  const raw = params.get("seed");
  if (raw !== null && /^\d+$/.test(raw)) {
    const n = Number(raw);
    if (n <= MAX_SEED) return n;
  }
  return draw() >>> 0;
}
