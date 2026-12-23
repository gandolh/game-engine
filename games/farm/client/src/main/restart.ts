import { parseRun, serializeRun, type RunDescriptor } from "@farm/sim-core/run-descriptor";

export function leaveRunForReload(run: RunDescriptor): void {
  history.replaceState({ startRun: serializeRun(run) }, "");
}

/** Takes the run out of the address too, so the reload opens the home screen with its usual seed. */
export function leaveForNewRun(): void {
  history.replaceState(null, "", location.pathname + location.search);
}

export function takeRunFromReload(): RunDescriptor | null {
  const state = history.state as { startRun?: unknown } | null;
  if (typeof state?.startRun !== "string") return null;
  history.replaceState(null, "");
  return parseRun(state.startRun);
}
