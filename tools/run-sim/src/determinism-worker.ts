import { parentPort } from "node:worker_threads";
import { runOnce, type RunResult } from "./run-core";
import { makePathfinder } from "./pathfinder";

export interface DeterminismJob {
  seed: number;
  pass: 0 | 1;
  ticksPerDay: number;
  maxDays: number;
  worldSeed?: number;
}

export interface DeterminismJobResult {
  seed: number;
  pass: 0 | 1;
  result: RunResult;
}

const port = parentPort;
if (!port) {
  throw new Error("determinism-worker must be run as a worker thread");
}

const handleJob = async (job: DeterminismJob): Promise<void> => {
  const result = runOnce({
    seed: job.seed,
    ticksPerDay: job.ticksPerDay,
    maxDays: job.maxDays,
    pathfinder: await makePathfinder(),
    ...(job.worldSeed !== undefined ? { worldSeed: job.worldSeed } : {}),
  });
  const out: DeterminismJobResult = { seed: job.seed, pass: job.pass, result };
  port.postMessage(out);
};

port.on("message", (job: DeterminismJob) => {
  void handleJob(job);
});
