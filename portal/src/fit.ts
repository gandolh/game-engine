export const MIN_WIDTH = 1280;
export const MIN_HEIGHT = 640;

export function canPlayHere(playsOnPhones: boolean, width: number, height: number): boolean {
  return playsOnPhones || (width >= MIN_WIDTH && height >= MIN_HEIGHT);
}

export const WARNING = "This game is unavailable for phones or tablets.";
