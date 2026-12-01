import type { RainField, WeatherKind } from "@engine/core";
import { EDG } from "@engine/core";

export interface ViewBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface WeatherInput {
  season?: string;
  condition?: string;
}

export function renderWeather(
  weather: WeatherInput | undefined,
  rain: RainField,
  view: ViewBounds,
  dt: number,
  spawnRainSplash: (wx: number, wy: number) => void,
): void {
  const isWinter = weather?.season === "winter";
  const isWet = weather?.condition === "rainy" || weather?.condition === "storm";
  const isStorm = weather?.condition === "storm";
  let kind: WeatherKind = "none";
  let intensity = 0;
  let color: string = EDG.skyBlue;
  if (isWet && isWinter) {
    kind = "snow";
    intensity = isStorm ? 1.0 : 0.6;
    color = EDG.white;
  } else if (isWet) {
    kind = "rain";
    intensity = isStorm ? 1.3 : 0.8;
    color = EDG.skyBlue;
  }
  rain.setConfig({ kind, intensity, color, alpha: kind === "snow" ? 0.85 : 0.5 });
  rain.update(dt, view, spawnRainSplash);
}
