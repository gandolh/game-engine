import type { SimInbound } from "@farm/sim-core/protocol";

export const INIT_BOUNDS = {
  seed: { min: 0, max: 0xffff_ffff },
  ticksPerDay: { min: 1, max: 100_000 },
  maxDays: { min: 1, max: 10_000 },
} as const;

const MAX_SLOT_INDEX = 1023;

export interface ValidationError {
  code: "not-an-object" | "missing-type" | "unknown-type" | "out-of-range" | "wrong-type";
  field?: string;
  message: string;
}

export type ValidationResult = { ok: true; msg: SimInbound } | { ok: false; error: ValidationError };

function reject(code: ValidationError["code"], message: string, field?: string): ValidationResult {
  return { ok: false, error: field === undefined ? { code, message } : { code, field, message } };
}

function isBoundedInt(v: unknown, min: number, max: number): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
}

function requireBoundedInt(raw: Record<string, unknown>, field: keyof typeof INIT_BOUNDS): ValidationResult | null {
  const { min, max } = INIT_BOUNDS[field];
  const v = raw[field];
  if (typeof v !== "number" || !Number.isFinite(v)) {
    return reject("wrong-type", `init.${field} must be a finite number`, field);
  }
  if (!isBoundedInt(v, min, max)) {
    return reject(
      "out-of-range",
      `init.${field} must be an integer in [${String(min)}, ${String(max)}] — got ${String(v)}`,
      field,
    );
  }
  return null;
}

function isAxis(v: unknown, a: string, b: string): boolean {
  return v === null || v === a || v === b;
}

export function validateInbound(raw: unknown): ValidationResult {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return reject("not-an-object", "message must be a JSON object");
  }
  const m = raw as Record<string, unknown>;
  if (typeof m["type"] !== "string") {
    return reject("missing-type", "message.type must be a string");
  }

  switch (m["type"]) {
    case "stop":
    case "step":
    case "skipToHighlight":
      return { ok: true, msg: { type: m["type"] } as SimInbound };

    case "pause":
      if (typeof m["paused"] !== "boolean") {
        return reject("wrong-type", "pause.paused must be a boolean", "paused");
      }
      return { ok: true, msg: { type: "pause", paused: m["paused"] } };

    case "profile":
      if (typeof m["enabled"] !== "boolean") {
        return reject("wrong-type", "profile.enabled must be a boolean", "enabled");
      }
      return { ok: true, msg: { type: "profile", enabled: m["enabled"] } };

    case "speed":
      if (typeof m["multiplier"] !== "number" || !Number.isFinite(m["multiplier"])) {
        return reject("wrong-type", "speed.multiplier must be a finite number", "multiplier");
      }
      return { ok: true, msg: { type: "speed", multiplier: m["multiplier"] } };

    case "init": {
      for (const field of ["seed", "ticksPerDay", "maxDays"] as const) {
        const bad = requireBoundedInt(m, field);
        if (bad !== null) return bad;
      }
      if (typeof m["tickRateHz"] !== "number" || !Number.isFinite(m["tickRateHz"])) {
        return reject("wrong-type", "init.tickRateHz must be a finite number", "tickRateHz");
      }
      if (m["clientId"] !== undefined && typeof m["clientId"] !== "string") {
        return reject("wrong-type", "init.clientId must be a string when present", "clientId");
      }
      if (typeof m["clientId"] === "string" && m["clientId"].length > 128) {
        return reject("out-of-range", "init.clientId must be at most 128 characters", "clientId");
      }
      if (m["resume"] !== undefined && typeof m["resume"] !== "boolean") {
        return reject("wrong-type", "init.resume must be a boolean when present", "resume");
      }
      if (m["resume"] === true && !m["clientId"]) {
        return reject("wrong-type", "init.clientId must be a string with init.resume", "clientId");
      }
      const msg: SimInbound = {
        type: "init",
        seed: m["seed"] as number,
        ticksPerDay: m["ticksPerDay"] as number,
        maxDays: m["maxDays"] as number,
        tickRateHz: m["tickRateHz"],
      };
      if (typeof m["clientId"] === "string") msg.clientId = m["clientId"];
      if (m["resume"] === true) msg.resume = true;
      return { ok: true, msg };
    }

    case "input": {
      if (!isAxis(m["moveX"], "left", "right")) {
        return reject("wrong-type", 'input.moveX must be "left" | "right" | null', "moveX");
      }
      if (!isAxis(m["moveY"], "up", "down")) {
        return reject("wrong-type", 'input.moveY must be "up" | "down" | null', "moveY");
      }
      if (typeof m["action"] !== "boolean") {
        return reject("wrong-type", "input.action must be a boolean", "action");
      }
      const slot = m["selectSlot"];
      if (slot !== null && !isBoundedInt(slot, 0, MAX_SLOT_INDEX)) {
        return reject(
          "out-of-range",
          `input.selectSlot must be null or an integer in [0, ${String(MAX_SLOT_INDEX)}]`,
          "selectSlot",
        );
      }
      const tile = m["actionTile"];
      if (tile !== undefined && tile !== null) {
        if (typeof tile !== "object" || Array.isArray(tile)) {
          return reject("wrong-type", "input.actionTile must be an object or null", "actionTile");
        }
        const t = tile as Record<string, unknown>;
        if (
          typeof t["x"] !== "number" ||
          !Number.isFinite(t["x"]) ||
          typeof t["y"] !== "number" ||
          !Number.isFinite(t["y"])
        ) {
          return reject("wrong-type", "input.actionTile.x/y must be finite numbers", "actionTile");
        }
      }
      const msg: SimInbound = {
        type: "input",
        moveX: m["moveX"] as "left" | "right" | null,
        moveY: m["moveY"] as "up" | "down" | null,
        action: m["action"],
        selectSlot: slot,
      };
      if (tile !== undefined) {
        msg.actionTile = tile === null ? null : { x: (tile as { x: number }).x, y: (tile as { y: number }).y };
      }
      return { ok: true, msg };
    }

    case "swap-slots": {
      for (const field of ["a", "b"] as const) {
        if (!isBoundedInt(m[field], 0, MAX_SLOT_INDEX)) {
          return reject(
            "out-of-range",
            `swap-slots.${field} must be an integer in [0, ${String(MAX_SLOT_INDEX)}]`,
            field,
          );
        }
      }
      return { ok: true, msg: { type: "swap-slots", a: m["a"] as number, b: m["b"] as number } };
    }

    default:
      return reject("unknown-type", `unknown message type "${m["type"]}"`);
  }
}
