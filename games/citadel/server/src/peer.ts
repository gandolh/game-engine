import type { WorkerOutbound } from "@citadel/sim-core/snapshot";

export type SendFn = (msg: WorkerOutbound) => void;

export interface Peer {
  readonly send: SendFn;
  readonly playerId: number;
}
