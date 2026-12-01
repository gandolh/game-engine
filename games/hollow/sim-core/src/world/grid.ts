export const GRID_SIZE = 64;

export function clampToGrid(v: number): number {
  return Math.max(0, Math.min(GRID_SIZE - 1, v));
}

export const HEARTH_TILE: { readonly gx: number; readonly gy: number } = {
  gx: Math.floor(GRID_SIZE / 2),
  gy: Math.floor(GRID_SIZE / 2),
};

export const GRAVEYARD_TILE: { readonly gx: number; readonly gy: number } = {
  gx: Math.floor(GRID_SIZE / 2) + 12,
  gy: Math.floor(GRID_SIZE / 2) + 12,
};
