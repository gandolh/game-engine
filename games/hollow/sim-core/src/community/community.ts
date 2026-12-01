export interface CommunityTile {
  readonly gx: number;
  readonly gy: number;
}

export interface CommunityNorms {
  shareRate: number;
  cooperationExpectation: number;
  admissionPolicy?: number;
}

export interface Community {
  readonly id: number;
  members: number[];
  stockpile: Record<string, number>;
  territory: CommunityTile[];
  norms: CommunityNorms;
  readonly formedTick: number;
  leaderId: number | null;
  standing: Record<number, number>;
}
