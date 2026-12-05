export const MIN_WIDTH = 1280;
export const MIN_HEIGHT = 640;

export function canPlayHere(playsOnPhones: boolean, width: number, height: number): boolean {
  return playsOnPhones || (width >= MIN_WIDTH && height >= MIN_HEIGHT);
}

export const WARNING = `This game needs a window at least ${MIN_WIDTH} by ${MIN_HEIGHT} pixels.`;
