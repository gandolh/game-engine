import { HOLLOW_PAL } from "./render/hollow-palette";
import { chartScale } from "./metrics-data";

export interface ChartSeries {
  readonly values: readonly number[];
  readonly colorRole: keyof typeof HOLLOW_PAL;
}

export interface ChartDrawOptions {
  readonly width: number;
  readonly height: number;
}

export interface ChartCtx {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  clearRect(x: number, y: number, w: number, h: number): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  stroke(): void;
}

const LINE_WIDTH = 1.5;

export function drawLineChart(ctx: ChartCtx, series: readonly ChartSeries[], opts: ChartDrawOptions): void {
  ctx.clearRect(0, 0, opts.width, opts.height);
  ctx.fillStyle = HOLLOW_PAL.ink;
  ctx.fillRect(0, 0, opts.width, opts.height);

  for (const s of series) {
    if (s.values.length < 2) continue;
    const scale = chartScale(s.values);
    const span = scale.max - scale.min;
    ctx.strokeStyle = HOLLOW_PAL[s.colorRole];
    ctx.lineWidth = LINE_WIDTH;
    ctx.beginPath();
    const last = s.values.length - 1;
    s.values.forEach((v, i) => {
      const x = (i / last) * opts.width;
      const y = opts.height - ((v - scale.min) / span) * opts.height;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
}
