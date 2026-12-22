/**
 * Where a panel starts on one axis: a whole pixel, and never before `edge`. A half pixel cuts the top row off every
 * letter. Give no edge for a panel that follows something in the world and may leave the screen with it.
 */
export function panelStart(start: number, edge = -Infinity): number {
  return Math.max(edge, Math.round(start));
}
