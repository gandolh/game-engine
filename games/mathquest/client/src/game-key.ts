/** A key held with Ctrl, Alt or the command key is the browser's shortcut, not the game's. */
export function isGameKey(e: { ctrlKey: boolean; altKey: boolean; metaKey: boolean }): boolean {
  return !(e.ctrlKey || e.altKey || e.metaKey);
}
