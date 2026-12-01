import { EDG } from "@engine/core";
import { box, label, panel } from "@engine/ui";
import type { ContainerNode, LabelNode } from "@engine/ui";
import { phaseForFraction, dayFraction, type DayPhase } from "@farm/sim-core/systems/day-phase";
import { seasonForDay, type Season } from "@farm/sim-core/protocols/weather";

export interface WorldClockState {
  tick: number;
  ticksPerDay: number;
  day: number;
}

const PHASE_LABEL: Record<DayPhase, string> = {
  morning: "Morning",
  work: "Day",
  evening: "Evening",
  night: "Night",
};

const PHASE_COLOR: Record<DayPhase, string> = {
  morning: EDG.yellow,
  work: EDG.cream,
  evening: EDG.clay,
  night: EDG.steel,
};

const SEASON_COLOR: Record<Season, string> = {
  spring: EDG.green,
  summer: EDG.gold,
  autumn: EDG.clay,
  winter: EDG.skyBlue,
};

function seasonLabel(season: Season): string {
  return season.charAt(0).toUpperCase() + season.slice(1);
}

export function fractionToTimeLabel(f: number): string {
  const totalMinutes = Math.floor(f * 20 * 60);
  const hour = (6 + Math.floor(totalMinutes / 60)) % 24;
  const min = totalMinutes % 60;
  const suffix = hour < 12 ? "AM" : "PM";
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(min).padStart(2, "0")} ${suffix}`;
}

export interface WorldClock {
  readonly root: ContainerNode;
  refresh(state: WorldClockState): boolean;
}

export function createWorldClock(): WorldClock {
  const seasonLbl = label(seasonLabel("spring"), { color: SEASON_COLOR.spring });
  const dayLbl = label("Day 1", { color: EDG.tan });
  const timeLbl = label(fractionToTimeLabel(0), { color: PHASE_COLOR.work });
  const phaseLbl = label(`[${PHASE_LABEL.work}]`, { color: PHASE_COLOR.work });

  const dot1 = label("-", { color: EDG.slate });
  const dot2 = label("-", { color: EDG.slate });

  const row = box({ direction: "row", gap: 8, align: "center" }, [seasonLbl, dot1, dayLbl, dot2, timeLbl, phaseLbl]);
  const root = panel({ direction: "row", align: "center" }, [row]);

  let changed = false;
  let firstRefresh = true;

  function setText(lbl: LabelNode, text: string): void {
    if (lbl.text !== text) {
      lbl.text = text;
      changed = true;
    }
  }
  function setColor(lbl: LabelNode, color: string): void {
    if (lbl.color !== color) lbl.color = color;
  }

  function refresh(state: WorldClockState): boolean {
    changed = false;

    const season = seasonForDay(state.day);
    const frac = dayFraction(state.tick, state.ticksPerDay);
    const phase = phaseForFraction(frac);

    setText(seasonLbl, seasonLabel(season));
    setColor(seasonLbl, SEASON_COLOR[season]);

    setText(dayLbl, `Day ${state.day}`);

    setText(timeLbl, fractionToTimeLabel(frac));
    setColor(timeLbl, PHASE_COLOR[phase]);

    setText(phaseLbl, `[${PHASE_LABEL[phase]}]`);
    setColor(phaseLbl, PHASE_COLOR[phase]);

    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  return { root, refresh };
}
