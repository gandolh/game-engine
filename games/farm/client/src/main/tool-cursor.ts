export function cursorFile(frame: string): string {
  return `cursors/${frame.replaceAll("/", "-")}.png`;
}

export function toolCursor(frame: string | undefined, baseUrl: string): string {
  return frame ? `url(${baseUrl}${cursorFile(frame)}) 16 16, crosshair` : "default";
}
