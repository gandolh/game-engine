export interface InspectAppearance {
  readonly height: number;
  readonly build: number;
  readonly skinTone: string;
  readonly hairTone: string;
}

export interface InspectGenome {
  readonly behavior: Readonly<Record<string, number>>;
  readonly aptitude: Readonly<Record<string, number>>;
  readonly appearance: InspectAppearance;
}

export interface InspectBdi {
  readonly action: string;
  readonly intentionKind: string | null;
  readonly starving: boolean;
  readonly foodDepletedTicks: number;
  readonly violentDeath: boolean;
}

export interface InspectRelationship {
  readonly peerId: number;
  readonly peerName: string;
  readonly score: number;
}

export interface InspectKinRef {
  readonly id: number;
  readonly name: string;
}

export interface InspectKin {
  readonly parents: readonly InspectKinRef[];
  readonly children: readonly InspectKinRef[];
  readonly partner: InspectKinRef | null;
}

export interface InspectCommunity {
  readonly id: number;
  readonly memberCount: number;
  readonly shareRate: number;
  readonly cooperationExpectation: number;
  readonly admissionPolicy: number;
  readonly leaderId: number | null;
  readonly leaderName: string | null;
  readonly isLeader: boolean;
  readonly standing: number;
}

export type InspectDeathCause = "oldAge" | "starvation" | "violence" | "disease";

export interface InspectDetail {
  readonly id: number;
  readonly name: string;
  readonly alive: boolean;
  readonly stage: string;
  readonly ageTicks: number;
  readonly communityId: number | null;
  readonly householdId: number | null;
  readonly genome: InspectGenome;
  readonly needs: Readonly<Record<string, number>> | null;
  readonly starving: boolean;
  readonly bdi: InspectBdi | null;
  readonly relationships: readonly InspectRelationship[];
  readonly kin: InspectKin;
  readonly community: InspectCommunity | null;
  readonly deathCause: InspectDeathCause | null;
  readonly deathTick: number | null;
}
