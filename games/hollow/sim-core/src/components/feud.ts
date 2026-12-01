export interface Feud {
  byId: Map<number, number>;
}

export function makeFeud(): Feud {
  return { byId: new Map() };
}
