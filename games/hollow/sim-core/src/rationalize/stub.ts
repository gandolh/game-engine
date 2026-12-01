import type { Rationalizer, RationalizerRequest, RationalizerResult } from "./types";

export function stubRationale(request: RationalizerRequest): string {
  const chosen = request.candidates[request.bdiChoiceIndex];
  const kind = chosen ? chosen.kind : "nothing";
  const score = chosen ? chosen.score.toFixed(3) : "0.000";
  return `agent ${request.agentId} at tick ${request.tick}: keeping the substrate's ${kind} (score ${score}) out of ${request.candidates.length} feasible option(s)`;
}

export interface StubRationalizerOptions {
  readonly respond?: (request: RationalizerRequest) => unknown;
  readonly failWith?: (request: RationalizerRequest) => string | null;
  readonly name?: string;
}

export function createStubRationalizer(opts: StubRationalizerOptions = {}): Rationalizer {
  const respond =
    opts.respond ??
    ((request: RationalizerRequest) => ({
      choiceIndex: request.bdiChoiceIndex,
      rationale: stubRationale(request),
    }));
  let mailbox: RationalizerResult[] = [];

  return {
    name: opts.name ?? "stub",
    submit(request: RationalizerRequest): void {
      const failure = opts.failWith?.(request) ?? null;
      mailbox.push(
        failure !== null ? { request, response: null, error: failure } : { request, response: respond(request) },
      );
    },
    poll(): readonly RationalizerResult[] {
      const batch = mailbox;
      mailbox = [];
      return batch;
    },
  };
}
