export interface Disease {
  readonly infectedTick: number;
  sickDays: number;
  treated: boolean;
}

export function makeDisease(infectedTick: number): Disease {
  return { infectedTick, sickDays: 0, treated: false };
}
