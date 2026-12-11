export const STEP_TICKS = 8;

export function smoothPath(
  path: ReadonlyArray<{ x: number; y: number }>,
  isWalkable: (x: number, y: number) => boolean,
): { x: number; y: number }[] {
  const start = path[0];
  if (start === undefined || path.length <= 2) return path.map((p) => ({ x: p.x, y: p.y }));

  const lineOfSight = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    let x = a.x;
    let y = a.y;
    const dxAbs = Math.abs(b.x - a.x);
    const dyAbs = Math.abs(b.y - a.y);
    const sx = a.x < b.x ? 1 : -1;
    const sy = a.y < b.y ? 1 : -1;
    let err = dxAbs - dyAbs;
    for (let guard = dxAbs + dyAbs + 1; guard > 0; guard -= 1) {
      if (x === b.x && y === b.y) return true;
      const e2 = 2 * err;
      let movedX = false;
      let movedY = false;
      if (e2 > -dyAbs) {
        err -= dyAbs;
        x += sx;
        movedX = true;
      }
      if (e2 < dxAbs) {
        err += dxAbs;
        y += sy;
        movedY = true;
      }
      if (!isWalkable(x, y)) return false;
      if (movedX && movedY && !isWalkable(x - sx, y) && !isWalkable(x, y - sy)) {
        return false;
      }
    }
    return true;
  };

  const turns: { x: number; y: number }[] = [];
  let from = start;
  let anchor = 0;
  while (anchor < path.length - 1) {
    let farthest = anchor + 1;
    for (let j = anchor + 2; j < path.length; j += 1) {
      const to = path[j];
      if (to !== undefined && lineOfSight(from, to)) farthest = j;
      else break;
    }
    const next = path[farthest];
    if (next === undefined) break;
    turns.push(next);
    from = next;
    anchor = farthest;
  }

  const dense: { x: number; y: number }[] = [{ x: start.x, y: start.y }];
  let a = start;
  for (const b of turns) {
    let x = a.x;
    let y = a.y;
    const dxAbs = Math.abs(b.x - a.x);
    const dyAbs = Math.abs(b.y - a.y);
    const sx = a.x < b.x ? 1 : -1;
    const sy = a.y < b.y ? 1 : -1;
    let err = dxAbs - dyAbs;
    for (let guard = dxAbs + dyAbs + 1; guard > 0; guard -= 1) {
      if (x === b.x && y === b.y) break;
      const e2 = 2 * err;
      if (e2 > -dyAbs) {
        err -= dyAbs;
        x += sx;
      }
      if (e2 < dxAbs) {
        err += dxAbs;
        y += sy;
      }
      dense.push({ x, y });
    }
    a = b;
  }
  return dense;
}
