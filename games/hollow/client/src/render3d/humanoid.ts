import { box, merge, translate, rotateY, type Mesh, type Vec3, type Material } from "@engine/core/render3d";
import { SKIN_TONE_ROLES, HAIR_TONE_ROLES } from "@hollow/sim-core/components";
import { HOLLOW_PAL } from "../render/hollow-palette";
import { toFloatRgb } from "./materials";

export const CLOTH_KEY = "clay" as const;

export const AGENT_MATERIAL_KEYS = [...SKIN_TONE_ROLES, ...HAIR_TONE_ROLES, CLOTH_KEY] as const;

export type AgentMaterialKey = (typeof AGENT_MATERIAL_KEYS)[number];

export function buildAgentMaterialList(): Material[] {
  return AGENT_MATERIAL_KEYS.map((k) => ({ color: toFloatRgb(HOLLOW_PAL[k]) }));
}

export type PoseKey = "stand" | "walkA" | "walkB" | "work" | "interact" | "aggress" | "eat";

export const POSE_KEYS: readonly PoseKey[] = ["stand", "walkA", "walkB", "work", "interact", "aggress", "eat"];

interface PoseAngles {
  readonly armL: number;
  readonly armR: number;
  readonly legL: number;
  readonly legR: number;
  readonly lean: number;
}

const WALK_LEG_SWING = 0.45;
const WALK_ARM_SWING = 0.35;
const WALK_LEAN = 0.05;

const POSES: Readonly<Record<PoseKey, PoseAngles>> = {
  stand: { armL: 0, armR: 0, legL: 0, legR: 0, lean: 0 },
  walkA: { armL: WALK_ARM_SWING, armR: -WALK_ARM_SWING, legL: -WALK_LEG_SWING, legR: WALK_LEG_SWING, lean: -WALK_LEAN },
  walkB: { armL: -WALK_ARM_SWING, armR: WALK_ARM_SWING, legL: WALK_LEG_SWING, legR: -WALK_LEG_SWING, lean: -WALK_LEAN },
  work: { armL: -0.85, armR: -0.85, legL: 0, legR: 0, lean: -0.35 },
  interact: { armL: 0, armR: -1.1, legL: 0, legR: 0, lean: -0.08 },
  aggress: { armL: -1.5, armR: -1.5, legL: 0, legR: 0, lean: -0.18 },
  eat: { armL: 0, armR: -1.85, legL: 0, legR: 0, lean: 0 },
};

const ACTION_POSE: Readonly<Record<string, PoseKey>> = {
  idle: "stand",
  rest: "stand",
  walk: "stand",
  work: "work",
  help: "work",
  teach: "work",
  gift: "interact",
  share: "interact",
  trade: "interact",
  attack: "aggress",
  sabotage: "aggress",
  steal: "aggress",
  rumor: "aggress",
  eat: "eat",
};

export function poseForAction(action: string): PoseKey {
  return ACTION_POSE[action] ?? "stand";
}

const LEG_W = 0.16;
const LEG_D = 0.16;
const LEG_H = 0.7;
const LEG_GAP = 0.03;
const HIP_Z = LEG_H;

const TORSO_W = 0.3;
const TORSO_D = 0.5;
const TORSO_H = 0.55;
const SHOULDER_Z = HIP_Z + TORSO_H;

const ARM_W = 0.14;
const ARM_D = 0.14;
const ARM_H = 0.5;
const ARM_GAP = 0.02;

const HEAD_SIZE = 0.32;
const NECK_GAP = 0.02;
const HEAD_Z = SHOULDER_Z + NECK_GAP;

const HAIR_PAD = 1.08;
const HAIR_H = HEAD_SIZE * 0.55;

const FOOT_LEN = 0.24;
const FOOT_H = 0.08;

export const HEAD_TOP_LOCAL: Vec3 = [0, 0, HEAD_Z + HEAD_SIZE];

function rotateAboutPivotY(mesh: Mesh, pivot: Vec3, rad: number): Mesh {
  if (rad === 0) return mesh;
  const toOrigin: Vec3 = [-pivot[0], -pivot[1], -pivot[2]];
  return translate(rotateY(translate(mesh, toOrigin), rad), pivot);
}

function buildLeg(side: "L" | "R", clothKey: string, angle: number): Mesh {
  const sign = side === "L" ? -1 : 1;
  const yMin = sign < 0 ? -(LEG_GAP + LEG_D) : LEG_GAP;
  const yCenter = yMin + LEG_D / 2;
  const legBox = translate(box([LEG_W, LEG_D, LEG_H], clothKey), [-LEG_W / 2, yMin, 0]);
  const footBox = translate(box([FOOT_LEN, LEG_D, FOOT_H], clothKey), [-FOOT_LEN * 0.4, yMin, 0]);
  const pivot: Vec3 = [0, yCenter, HIP_Z];
  return rotateAboutPivotY(merge(legBox, footBox), pivot, angle);
}

function buildArm(side: "L" | "R", skinKey: string, angle: number): Mesh {
  const sign = side === "L" ? -1 : 1;
  const yMin = sign < 0 ? -(TORSO_D / 2 + ARM_GAP + ARM_D) : TORSO_D / 2 + ARM_GAP;
  const yCenter = yMin + ARM_D / 2;
  const armBox = translate(box([ARM_W, ARM_D, ARM_H], skinKey), [-ARM_W / 2, yMin, SHOULDER_Z - ARM_H]);
  const pivot: Vec3 = [0, yCenter, SHOULDER_Z];
  return rotateAboutPivotY(armBox, pivot, angle);
}

function buildTorso(clothKey: string): Mesh {
  return translate(box([TORSO_W, TORSO_D, TORSO_H], clothKey), [-TORSO_W / 2, -TORSO_D / 2, HIP_Z]);
}

function buildHead(skinKey: string): Mesh {
  return translate(box([HEAD_SIZE, HEAD_SIZE, HEAD_SIZE], skinKey), [-HEAD_SIZE / 2, -HEAD_SIZE / 2, HEAD_Z]);
}

function buildHairCap(hairKey: string): Mesh {
  const size = HEAD_SIZE * HAIR_PAD;
  const z = HEAD_Z + HEAD_SIZE - HAIR_H * 0.4;
  return translate(box([size, size, HAIR_H], hairKey), [-size / 2, -size / 2, z]);
}

export interface BuildHumanoidOptions {
  readonly skinKey: string;
  readonly hairKey: string;
  readonly clothKey: string;
  readonly pose: PoseKey;
}

export function buildHumanoid(opts: BuildHumanoidOptions): Mesh {
  const { skinKey, hairKey, clothKey, pose } = opts;
  const angles = POSES[pose];

  const legL = buildLeg("L", clothKey, angles.legL);
  const legR = buildLeg("R", clothKey, angles.legR);
  const armL = buildArm("L", skinKey, angles.armL);
  const armR = buildArm("R", skinKey, angles.armR);
  const torso = buildTorso(clothKey);
  const head = buildHead(skinKey);
  const hair = buildHairCap(hairKey);

  const upperBodyBind = merge(torso, head, hair, armL, armR);
  const hipPivot: Vec3 = [0, 0, HIP_Z];
  const upperBody = rotateAboutPivotY(upperBodyBind, hipPivot, angles.lean);

  return merge(legL, legR, upperBody);
}

const CHILD_STAGE_SCALE = 0.6;
const ADULT_STAGE_SCALE = 1.0;
const ELDER_STAGE_SCALE = 0.94;

export function stageScale(stage: string): number {
  if (stage === "child") return CHILD_STAGE_SCALE;
  if (stage === "elder") return ELDER_STAGE_SCALE;
  return ADULT_STAGE_SCALE;
}

export function hashAgentId(id: number): number {
  let h = (id ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

const TINT_MIN = 0.92;
const TINT_MAX = 1.08;

export function humanoidTint(agentId: number): readonly [number, number, number, number] {
  const h = hashAgentId(agentId);
  const t = TINT_MIN + ((h % 10000) / 10000) * (TINT_MAX - TINT_MIN);
  return [t, t, t, 1];
}

export function variantKey(skinKey: string, hairKey: string, pose: PoseKey): string {
  return `${skinKey}|${hairKey}|${pose}`;
}

export class VariantCache<T> {
  private readonly cache = new Map<string, T>();

  getOrBuild(key: string, build: () => T): T {
    let value = this.cache.get(key);
    if (value === undefined) {
      value = build();
      this.cache.set(key, value);
    }
    return value;
  }

  get size(): number {
    return this.cache.size;
  }
}
