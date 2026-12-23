import type { ProfileReport } from "@engine/core";
import type { RenderSnapshot } from "../snapshot/render-snapshot";
import type { StaticLayerGrid } from "./static-layer-codec";

export interface SimInitMsg {
  type: "init";
  seed: number;
  ticksPerDay: number;
  maxDays: number;
  tickRateHz: number;

  pathfinderWasm?: ArrayBuffer;

  clientId?: string;

  /** A page that comes back: join the run this names and steer it, or be refused with `RUN_GONE`. Starts nothing. */
  resume?: boolean;
}

/** The code of the refusal when a `resume` names a run the server doesn't have. */
export const RUN_GONE = "run-gone";

/** The close code for a socket whose run a `resume` has taken over. */
export const CLOSE_TAKEN_OVER = 4001;

export interface SimStopMsg {
  type: "stop";
}

export interface SimPauseMsg {
  type: "pause";
  paused: boolean;
}

export interface SimSpeedMsg {
  type: "speed";
  multiplier: number;
}

export interface SimStepMsg {
  type: "step";
}

export interface SimInputMsg {
  type: "input";

  moveX: "left" | "right" | null;
  moveY: "up" | "down" | null;
  action: boolean;

  selectSlot: number | null;

  actionTile?: { x: number; y: number } | null;
}

export interface SimSwapSlotsMsg {
  type: "swap-slots";
  a: number;
  b: number;
}

export interface SimProfileToggleMsg {
  type: "profile";
  enabled: boolean;
}

export interface SimSkipToHighlightMsg {
  type: "skipToHighlight";
}

export type SimInbound =
  | SimInitMsg
  | SimStopMsg
  | SimPauseMsg
  | SimSpeedMsg
  | SimStepMsg
  | SimInputMsg
  | SimSwapSlotsMsg
  | SimProfileToggleMsg
  | SimSkipToHighlightMsg;

export interface SimStaticLayerMsg {
  type: "static-layer";

  grid: StaticLayerGrid;
  worldWidthPx: number;
  worldHeightPx: number;
  season?: import("../protocols/weather").Season;
}

export interface SimSnapshotMsg {
  type: "snapshot";
  snapshot: RenderSnapshot;
}

export interface SimProfileMsg {
  type: "profile";
  tick: number;
  report: ProfileReport;
}

export interface SimAttachMsg {
  type: "attach";
  owner: boolean;
}

export interface SimFaultMsg {
  type: "fault";
  /** The tick that threw, or -1 when the start threw and no tick ran. */
  tick: number;
  message: string;
}

export interface SimRejectedMsg {
  type: "rejected";
  forType: string | null;
  code: string;
  field?: string;
  message: string;
}

export type SimOutbound =
  SimStaticLayerMsg | SimSnapshotMsg | SimProfileMsg | SimAttachMsg | SimRejectedMsg | SimFaultMsg;
