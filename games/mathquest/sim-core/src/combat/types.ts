export type CombatAction = "attack" | "heal" | "shield";

export type CombatPhase = "await_action" | "await_answer" | "teach" | "won" | "lost";

export type Grade = 1 | 2 | 3 | 4;

export type MathTopic = "addition" | "subtraction" | "multiplication" | "comparison";

export type ProblemKind = "typed" | "choice";

interface ProblemCommon {
  readonly topic: MathTopic;
  readonly grade: Grade;
  readonly prompt: string;
  readonly teach: string;
}

export interface TypedProblem extends ProblemCommon {
  readonly kind: "typed";
  readonly answer: number;
}

export interface ChoiceProblem extends ProblemCommon {
  readonly kind: "choice";
  readonly choices: readonly string[];
  readonly answerIndex: number;
}

export type Problem = TypedProblem | ChoiceProblem;

export type ProblemView =
  | { readonly kind: "typed"; readonly topic: MathTopic; readonly grade: Grade; readonly prompt: string }
  | {
      readonly kind: "choice";
      readonly topic: MathTopic;
      readonly grade: Grade;
      readonly prompt: string;
      readonly choices: readonly string[];
      readonly disabledChoices: readonly number[];
    };

export type AnswerResponse =
  { readonly kind: "typed"; readonly value: number } | { readonly kind: "choice"; readonly index: number };

export interface CombatantView {
  readonly hp: number;
  readonly maxHp: number;
  readonly block: number;
}

export type EnemySprite = "dragon" | "balaur" | "strigoi" | "varcolac" | "capcaun" | "muma";

/** What a creature does on its next turn: hit, hit hard, or raise block. Telegraphed before the child acts. */
export type IntentKind = "strike" | "heavy" | "guard";

export interface EnemyView extends CombatantView {
  readonly name: string;
  readonly title: string;
  readonly sprite: EnemySprite;
  readonly intentKind: IntentKind;
  /** The hit a strike or heavy will deal, or the block a guard will raise. */
  readonly intent: number;
}

export type PlayerResult =
  | { kind: "none" }
  | { kind: "landed"; action: CombatAction; amount: number; blocked: number }
  | { kind: "fizzle"; action: CombatAction };

export type EnemyResult =
  { kind: "none" } | { kind: "enemy_hit"; amount: number; blocked: number } | { kind: "enemy_guard"; block: number };

export interface CombatSnapshot {
  readonly phase: CombatPhase;
  readonly warrior: CombatantView;
  readonly enemy: EnemyView;
  readonly problem: ProblemView | null;
  readonly grade: Grade;
  readonly teach: string | null;
  readonly hint: string | null;
  readonly turn: number;
  readonly lastPlayer: PlayerResult;
  readonly lastEnemy: EnemyResult;
  /** Right answers toward Ban de argint's next double, or null when the run doesn't own it. */
  readonly fourthDoubleCount: number | null;
}
