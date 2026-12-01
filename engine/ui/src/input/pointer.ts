/**
 * The click slop: how far a press may wander, in CSS px, and still be a click.
 *
 * A press that moves past it is a drag (a camera pan, a slider drag, a slot swap) and activates nothing; a press
 * released inside it is a click, wherever the pointer went within the slop. Every host measures it the same way,
 * from the press point ({@link pastSlop}), so a click and a pan never disagree about which one a gesture was.
 *
 * A mouse or a pen holds still to within a pixel or two while the button goes down and up, so 5 px is room enough
 * (corpus brief 35: with no room at all, a 1 px wobble turned a click into a drag and the button did nothing). A
 * fingertip rolls as it lifts, so a touch gets twice that (Android's own touch slop is 8 dp).
 */
export const CLICK_SLOP_PX = 5;

/** The click slop for a touch pointer. See {@link CLICK_SLOP_PX}. */
export const TOUCH_SLOP_PX = 10;

/** The click slop for a pointer of this `PointerEvent.pointerType` (`"mouse"`, `"pen"`, `"touch"`, or `""`). */
export function clickSlopPx(pointerType: string): number {
  return pointerType === "touch" ? TOUCH_SLOP_PX : CLICK_SLOP_PX;
}

/** Has a press moved past `slop`, `dx`/`dy` from where it went down? (Straight-line distance.) */
export function pastSlop(dx: number, dy: number, slop: number): boolean {
  return dx * dx + dy * dy > slop * slop;
}
