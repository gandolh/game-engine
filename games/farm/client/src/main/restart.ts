import { parseRun, serializeRun, type RunDescriptor } from "@farm/sim-core/run-descriptor";

export function leaveRunForReload(run: RunDescriptor): void {
  history.replaceState({ startRun: serializeRun(run) }, "");
}

export function takeRunFromReload(): RunDescriptor | null {
  const state = history.state as { startRun?: unknown } | null;
  if (typeof state?.startRun !== "string") return null;
  history.replaceState(null, "");
  return parseRun(state.startRun);
}
