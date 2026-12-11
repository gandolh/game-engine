import { CITADEL_PAL as EDG } from "../render/citadel-palette";
import { box, panel, label } from "@engine/ui";
import type { ContainerNode, LabelNode } from "@engine/ui";

const MAX_TOASTS = 4;
const TOAST_FADE_IN_MS = 160;
const TOAST_HOLD_MS = 4200;
const TOAST_FADE_MS = 450;

const TONE_COLORS: Record<"danger" | "warn" | "good" | "info", string> = {
  danger: EDG.salmon,
  warn: EDG.yellow,
  good: EDG.green,
  info: EDG.cyan,
};

export function toneOf(msg: string): "danger" | "warn" | "good" | "info" {
  const m = msg.toLowerCase();
  if (/fire|burn|raid|sack|starv|died|disease|outbreak|attack|breach/.test(m)) return "danger";
  if (/threat|hungry|sick|shortage|unrest|fled|abandon|low /.test(m)) return "warn";
  if (/risen|promoted|arrived|completed|built|harvest|trade|prosper|grew/.test(m)) return "good";
  return "info";
}

export function toastOpacity(age: number): number {
  if (age < TOAST_FADE_IN_MS) return age / TOAST_FADE_IN_MS;
  if (age < TOAST_HOLD_MS) return 1;
  if (age < TOAST_HOLD_MS + TOAST_FADE_MS) return 1 - (age - TOAST_HOLD_MS) / TOAST_FADE_MS;
  return 0;
}

interface LiveToast {
  readonly panel: ContainerNode;
  readonly bornMs: number;
}

export class ToastManager {
  readonly root: ContainerNode;
  private readonly live: LiveToast[] = [];
  private readonly liveRegion: HTMLElement | null;

  constructor(liveRegion?: HTMLElement | null) {
    this.root = box({ direction: "column", gap: 6, align: "center" }, []);
    this.liveRegion = liveRegion ?? null;
  }

  push(msg: string, nowMs: number): void {
    if (msg.trim() === "") return;
    while (this.live.length >= MAX_TOASTS) {
      const oldest = this.live.shift();
      if (oldest) this.detach(oldest.panel);
    }
    const lbl: LabelNode = label(msg, { color: TONE_COLORS[toneOf(msg)] });
    const p = panel({ direction: "row", padding: { top: 6, bottom: 6, left: 12, right: 12 } }, [lbl]);
    p.opacity = 0;
    this.root.children.push(p);
    this.live.push({ panel: p, bornMs: nowMs });
    if (this.liveRegion !== null) this.liveRegion.textContent = msg;
  }

  tick(nowMs: number): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const t = this.live[i];
      if (t === undefined) continue;
      const age = nowMs - t.bornMs;
      if (age >= TOAST_HOLD_MS + TOAST_FADE_MS) {
        this.detach(t.panel);
        this.live.splice(i, 1);
        continue;
      }
      t.panel.opacity = toastOpacity(age);
    }
  }

  private detach(p: ContainerNode): void {
    const i = this.root.children.indexOf(p);
    if (i >= 0) this.root.children.splice(i, 1);
  }
}

export function newEventsSince(
  prevSeq: number | null,
  eventsSeq: number,
  events: readonly string[],
): readonly string[] {
  if (events.length === 0) return [];
  if (prevSeq === null) return [];
  const newCount = Math.min(events.length, MAX_TOASTS, Math.max(0, eventsSeq - prevSeq));
  return newCount === 0 ? [] : events.slice(events.length - newCount);
}
