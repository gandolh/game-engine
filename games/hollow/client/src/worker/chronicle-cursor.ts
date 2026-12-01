export interface ChronicleCursor {
  readonly captured: number;
  readonly startIndex: number;
  readonly missed: number;
}

export function advanceChronicleCursor(liveLength: number, dropped: number, posted: number): ChronicleCursor {
  const captured = dropped + liveLength;
  const from = Math.max(posted, dropped);
  return {
    captured,
    startIndex: Math.min(Math.max(from - dropped, 0), liveLength),
    missed: Math.max(dropped - posted, 0),
  };
}
