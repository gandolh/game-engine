export interface Corpse {
  readonly deceasedId: number;
  readonly diedTick: number;
  gx: number;
  gy: number;
  buried: boolean;
  rotting: boolean;
  carriedBy: number | null;
}

export function makeCorpse(deceasedId: number, diedTick: number, gx: number, gy: number): Corpse {
  return { deceasedId, diedTick, gx, gy, buried: false, rotting: false, carriedBy: null };
}
