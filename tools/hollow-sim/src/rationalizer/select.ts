import { readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { mkdirSync } from "node:fs";
import {
  createStubRationalizer,
  createRecordingRationalizer,
  createReplayingRationalizer,
  type Rationalizer,
  type RationalizerCacheData,
} from "@hollow/sim-core/rationalize";
import { createClaudeRationalizerFromEnv } from "./claude-rationalizer";

export interface SelectRationalizerEnv {
  readonly kind: string;
  readonly model: string | undefined;
  readonly cachePath: string | undefined;
  readonly cacheMode: string;
}

export interface SelectedRationalizer {
  readonly rationalizer: Rationalizer | null;
  readonly finish: () => void;
  readonly note: string | null;
}

const OFF: SelectedRationalizer = { rationalizer: null, finish: () => {}, note: null };

function readCache(path: string): RationalizerCacheData {
  return JSON.parse(readFileSync(path, "utf8")) as RationalizerCacheData;
}

export function selectRationalizer(env: SelectRationalizerEnv): SelectedRationalizer {
  if (env.cachePath !== undefined && env.cacheMode === "replay") {
    const replay = createReplayingRationalizer(readCache(env.cachePath), { name: "replay" });
    return {
      rationalizer: replay,
      finish: () => {
        if (replay.missCount > 0) {
          console.warn(
            `WARNING: ${replay.missCount} cache miss(es) during replay — those decisions fell back to the BDI default, so this run is NOT a faithful replay. Missing keys: ${replay.missedKeys.slice(0, 3).join(", ")}${replay.missedKeys.length > 3 ? " …" : ""}`,
          );
        }
      },
      note: `replay from ${env.cachePath}`,
    };
  }

  let base: Rationalizer | null;
  if (env.kind === "stub") {
    base = createStubRationalizer();
  } else if (env.kind === "contrarian") {
    base = createStubRationalizer({
      name: "contrarian",
      respond: (req) => ({
        choiceIndex: req.candidates.length > 1 ? (req.bdiChoiceIndex + 1) % req.candidates.length : req.bdiChoiceIndex,
        rationale: "diagnostic: deliberately not the substrate's default",
      }),
    });
  } else if (env.kind === "claude") {
    base = createClaudeRationalizerFromEnv({
      ...(env.model !== undefined ? { model: env.model } : {}),
    });
    if (base === null) {
      console.warn(
        "WARNING: RATIONALIZER=claude but no ANTHROPIC_API_KEY is set — the seam stays OFF and the run uses the BDI substrate alone.",
      );
      return OFF;
    }
  } else {
    return OFF;
  }

  if (env.cachePath === undefined) {
    return { rationalizer: base, finish: () => {}, note: base.name };
  }

  const recorder = createRecordingRationalizer(base);
  const path = env.cachePath;
  return {
    rationalizer: recorder,
    finish: () => {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, `${JSON.stringify(recorder.snapshot(), null, 2)}\n`);
      console.log(`wrote rationalizer cache to ${path} (replay with RATIONALIZER_CACHE_MODE=replay)`);
    },
    note: `${base.name} (recording to ${path})`,
  };
}
