import { bootstrapMathquestSim } from "@mathquest/sim-core/sim-bootstrap";
import type {
  AnswerResponse,
  CombatAction,
  GameSnapshot,
  LifelineKind,
  Locale,
  MasteryStore,
} from "@mathquest/sim-core/sim-bootstrap";

export interface WorkerInitMessage {
  type: "init";
  seed: number;
  mastery: MasteryStore;
  locale: Locale;
}

export interface WorkerChooseNodeMessage {
  type: "choose-node";
  id: number;
}

export interface WorkerChooseActionMessage {
  type: "choose-action";
  action: CombatAction;
}

export interface WorkerSubmitAnswerMessage {
  type: "submit-answer";
  response: AnswerResponse;
}

export interface WorkerAcknowledgeTeachMessage {
  type: "acknowledge-teach";
}

export interface WorkerChooseLevelUpMessage {
  type: "choose-level-up";
  index: number;
}

export interface WorkerChooseRestMessage {
  type: "choose-rest";
  option: "heal" | "train";
}

export interface WorkerChooseLootMessage {
  type: "choose-loot";
  index: number;
}

export interface WorkerUseLifelineMessage {
  type: "use-lifeline";
  kind: LifelineKind;
}

export interface WorkerNewRunMessage {
  type: "new-run";
}

export type WorkerInbound =
  | WorkerInitMessage
  | WorkerChooseNodeMessage
  | WorkerChooseActionMessage
  | WorkerSubmitAnswerMessage
  | WorkerAcknowledgeTeachMessage
  | WorkerChooseLevelUpMessage
  | WorkerChooseRestMessage
  | WorkerChooseLootMessage
  | WorkerUseLifelineMessage
  | WorkerNewRunMessage;

export type WorkerOutbound = { type: "ready" } | { type: "snapshot"; snapshot: GameSnapshot; postMs?: number };

let sim: ReturnType<typeof bootstrapMathquestSim> | null = null;

let lastPostMs: number | null = null;

function postSnapshot(): void {
  if (sim === null) return;
  const snapshot = sim.getSnapshot();
  const t0 = performance.now();
  self.postMessage({
    type: "snapshot",
    snapshot,
    ...(lastPostMs !== null ? { postMs: lastPostMs } : {}),
  } satisfies WorkerOutbound);
  lastPostMs = performance.now() - t0;
}

self.onmessage = (event: MessageEvent<WorkerInbound>) => {
  const msg = event.data;
  if (sim === null && msg.type !== "init") {
    console.warn(`[mathquest worker] dropping "${msg.type}" received before "init"`);
  }
  switch (msg.type) {
    case "init": {
      sim = bootstrapMathquestSim({ seed: msg.seed, mastery: msg.mastery, locale: msg.locale });
      self.postMessage({ type: "ready" } satisfies WorkerOutbound);
      postSnapshot();
      break;
    }
    case "choose-node": {
      sim?.chooseNode(msg.id);
      postSnapshot();
      break;
    }
    case "choose-action": {
      sim?.chooseAction(msg.action);
      postSnapshot();
      break;
    }
    case "submit-answer": {
      sim?.submitAnswer(msg.response);
      postSnapshot();
      break;
    }
    case "acknowledge-teach": {
      sim?.acknowledgeTeach();
      postSnapshot();
      break;
    }
    case "choose-level-up": {
      sim?.chooseLevelUp(msg.index);
      postSnapshot();
      break;
    }
    case "choose-rest": {
      sim?.chooseRest(msg.option);
      postSnapshot();
      break;
    }
    case "choose-loot": {
      sim?.chooseLoot(msg.index);
      postSnapshot();
      break;
    }
    case "use-lifeline": {
      sim?.useLifeline(msg.kind);
      postSnapshot();
      break;
    }
    case "new-run": {
      sim?.newRun();
      postSnapshot();
      break;
    }
  }
};
