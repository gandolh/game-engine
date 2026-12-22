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
  readonly held: boolean;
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
    this.show(msg, nowMs, false);
  }

  hold(msg: string, nowMs: number): () => void {
    const toast = this.show(msg, nowMs, true);
    return () => this.remove(toast);
  }

  private show(msg: string, nowMs: number, held: boolean): LiveToast {
    while (this.live.length >= MAX_TOASTS) {
      const oldest = this.live.find((t) => !t.held);
      if (oldest === undefined) break;
      this.remove(oldest);
    }
    const lbl: LabelNode = label(msg, { color: TONE_COLORS[toneOf(msg)] });
    const p = panel({ direction: "row", padding: { top: 6, bottom: 6, left: 12, right: 12 } }, [lbl]);
    p.opacity = 0;
    this.root.children.push(p);
    const toast: LiveToast = { panel: p, bornMs: nowMs, held };
    this.live.push(toast);
    if (this.liveRegion !== null) this.liveRegion.textContent = msg;
    return toast;
  }

  tick(nowMs: number): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const t = this.live[i];
      if (t === undefined) continue;
      const age = nowMs - t.bornMs;
      if (t.held) {
        t.panel.opacity = toastOpacity(Math.min(age, TOAST_FADE_IN_MS));
        continue;
      }
      if (age >= TOAST_HOLD_MS + TOAST_FADE_MS) {
        this.remove(t);
        continue;
      }
      t.panel.opacity = toastOpacity(age);
    }
  }

  private remove(toast: LiveToast): void {
    const at = this.live.indexOf(toast);
    if (at >= 0) this.live.splice(at, 1);
    const child = this.root.children.indexOf(toast.panel);
    if (child >= 0) this.root.children.splice(child, 1);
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
