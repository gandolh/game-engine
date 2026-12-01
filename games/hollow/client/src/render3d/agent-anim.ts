import { multiply, rotationZ, scaling, translation, type Mat4, type Vec3 } from "@engine/core/render3d";
import type { InterpPos } from "./interp";
import { hashAgentId, poseForAction, type PoseKey } from "./humanoid";

export const STRIDE_TILES = 15.4;

export const MAX_GAIT_HZ = 4;

const MAX_FRAME_DT_S = 0.25;

export function initialGaitPhase(agentId: number): number {
  return (hashAgentId(agentId) % 10000) / 10000;
}

export function advanceGaitPhase(phase: number, distanceTiles: number, dtSeconds: number): number {
  const dt = Math.min(Math.max(dtSeconds, 0), MAX_FRAME_DT_S);
  const cycles = Math.min(Math.max(distanceTiles, 0) / STRIDE_TILES, MAX_GAIT_HZ * dt);
  const t = phase + cycles;
  return t - Math.floor(t);
}

export function gaitPoseFor(phase: number): PoseKey {
  return phase < 0.5 ? "walkA" : "walkB";
}

const BOB_AMPLITUDE = 0.05;

export function walkBob(phase: number): number {
  return Math.abs(Math.sin(phase * Math.PI * 2)) * BOB_AMPLITUDE;
}

export class AgentGaitTracker {
  private readonly lastPos = new Map<number, InterpPos>();
  private readonly phase = new Map<number, number>();
  private lastNowMs: number | undefined;
  private dtSeconds = 0;

  beginFrame(nowMs: number): void {
    this.dtSeconds = this.lastNowMs === undefined ? 0 : (nowMs - this.lastNowMs) / 1000;
    this.lastNowMs = nowMs;
  }

  update(agentId: number, pos: InterpPos): number {
    const prev = this.lastPos.get(agentId);
    const before = this.phase.get(agentId) ?? initialGaitPhase(agentId);
    const distance = prev ? Math.hypot(pos.x - prev.x, pos.y - prev.y) : 0;
    const next = advanceGaitPhase(before, distance, this.dtSeconds);
    this.phase.set(agentId, next);
    this.lastPos.set(agentId, pos);
    return next;
  }

  prune(aliveIds: ReadonlySet<number>): void {
    for (const id of this.phase.keys()) {
      if (!aliveIds.has(id)) {
        this.phase.delete(id);
        this.lastPos.delete(id);
      }
    }
  }
}

export function poseForAgent(action: string, moving: boolean, phase: number): PoseKey {
  if (moving || action === "walk") return gaitPoseFor(phase);
  return poseForAction(action);
}

const MOVE_EPS_SQ = 1e-6;

export interface FacingResult {
  readonly facing: number;
  readonly moving: boolean;
}

export function computeFacing(prev: InterpPos | undefined, next: InterpPos, lastFacing: number): FacingResult {
  if (!prev) return { facing: lastFacing, moving: false };
  const dx = next.x - prev.x;
  const dy = next.y - prev.y;
  if (dx * dx + dy * dy <= MOVE_EPS_SQ) return { facing: lastFacing, moving: false };
  return { facing: Math.atan2(dy, dx), moving: true };
}

export class AgentFacingTracker {
  private readonly lastPos = new Map<number, InterpPos>();
  private readonly lastFacing = new Map<number, number>();

  update(agentId: number, pos: InterpPos): FacingResult {
    const prev = this.lastPos.get(agentId);
    const result = computeFacing(prev, pos, this.lastFacing.get(agentId) ?? 0);
    this.lastFacing.set(agentId, result.facing);
    this.lastPos.set(agentId, pos);
    return result;
  }

  prune(aliveIds: ReadonlySet<number>): void {
    for (const id of this.lastPos.keys()) {
      if (!aliveIds.has(id)) {
        this.lastPos.delete(id);
        this.lastFacing.delete(id);
      }
    }
  }
}

export interface AgentModelInputs {
  readonly pos: { readonly x: number; readonly y: number };
  readonly groundZ: number;
  readonly facing: number;
  readonly heightGene: number;
  readonly buildGene: number;
  readonly stageScale: number;
  readonly bobOffset: number;
}

export function agentModelMatrix(inputs: AgentModelInputs): Mat4 {
  const { pos, groundZ, facing, heightGene, buildGene, stageScale, bobOffset } = inputs;
  const scaleVec: Vec3 = [buildGene * stageScale, buildGene * stageScale, heightGene * stageScale];
  return multiply(translation([pos.x, pos.y, groundZ + bobOffset]), multiply(rotationZ(facing), scaling(scaleVec)));
}
