import { CITADEL_PAL as EDG } from "./citadel-palette";
import { RainField } from "@engine/core";
import type { WeatherKind } from "@engine/core";

const RAINY_CADENCE = 5;

export interface WeatherVisual {
  kind: WeatherKind;
  intensity: number;
  color: string;
  alpha: number;
}

const CLEAR: WeatherVisual = { kind: "none", intensity: 0, color: EDG.white, alpha: 0 };

export function seasonToWeather(season: string, day: number): WeatherVisual {
  const d = Math.max(0, Math.floor(day));
  const isRainyDay = d % RAINY_CADENCE === 0;
  if (season === "winter") {
    return { kind: "snow", intensity: isRainyDay ? 1.0 : 0.55, color: EDG.white, alpha: 0.85 };
  }
  if (isRainyDay) {
    return { kind: "rain", intensity: 0.85, color: EDG.skyBlue, alpha: 0.5 };
  }
  return CLEAR;
}

export interface WeatherViewRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export class CitadelWeather {
  readonly field: RainField;

  constructor() {
    this.field = new RainField();
  }

  update(dtSec: number, season: string, day: number, view: WeatherViewRect): void {
    const v = seasonToWeather(season, day);
    this.field.setConfig({ kind: v.kind, intensity: v.intensity, color: v.color, alpha: v.alpha });
    this.field.update(dtSec, view);
  }

  get count(): number {
    return this.field.count;
  }
}
