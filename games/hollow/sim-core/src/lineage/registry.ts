import type { Genome } from "../components";

export type DeathCause = "oldAge" | "starvation" | "violence" | "disease";

export interface LineageEntry {
  readonly id: number;
  readonly genome: Genome;
  readonly parents: readonly [number, number] | null;
  readonly birthTick: number;
  deathTick: number | null;
  deathCause: DeathCause | null;
  readonly communityHistory: number[];
}

export interface RecordLineageInput {
  id: number;
  genome: Genome;
  parents: readonly [number, number] | null;
  birthTick: number;
}

export class LineageRegistry {
  private readonly byId = new Map<number, LineageEntry>();

  record(entry: RecordLineageInput): LineageEntry {
    const rec: LineageEntry = {
      id: entry.id,
      genome: entry.genome,
      parents: entry.parents,
      birthTick: entry.birthTick,
      deathTick: null,
      deathCause: null,
      communityHistory: [],
    };
    this.byId.set(entry.id, rec);
    return rec;
  }

  markDeath(id: number, tick: number, cause: DeathCause): void {
    const rec = this.byId.get(id);
    if (!rec) return;
    rec.deathTick = tick;
    rec.deathCause = cause;
  }

  get(id: number): LineageEntry | undefined {
    return this.byId.get(id);
  }

  all(): LineageEntry[] {
    return [...this.byId.values()].sort((a, b) => a.id - b.id);
  }

  areCloseKin(a: number, b: number): boolean {
    if (a === b) return true;
    const ea = this.byId.get(a);
    const eb = this.byId.get(b);
    if (!ea || !eb) return false;
    if (ea.parents && ea.parents.includes(b)) return true;
    if (eb.parents && eb.parents.includes(a)) return true;
    if (ea.parents && eb.parents) {
      const [pa1, pa2] = ea.parents;
      const [pb1, pb2] = eb.parents;
      if (pa1 === pb1 || pa1 === pb2 || pa2 === pb1 || pa2 === pb2) return true;
    }
    return false;
  }

  generationsOfDescent(): number {
    const memo = new Map<number, number>();
    const genOf = (id: number): number => {
      const cached = memo.get(id);
      if (cached !== undefined) return cached;
      const rec = this.byId.get(id);
      if (!rec || !rec.parents) {
        memo.set(id, 0);
        return 0;
      }
      const [pa, pb] = rec.parents;
      const gen = 1 + Math.max(genOf(pa), genOf(pb));
      memo.set(id, gen);
      return gen;
    };
    let max = 0;
    for (const id of this.byId.keys()) {
      max = Math.max(max, genOf(id));
    }
    return max;
  }
}
