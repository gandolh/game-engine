import type { SimContext, System, World, MessageBus, Rng } from "@engine/core";
import { PERFORMATIVE } from "@engine/core/agent";
import type { HollowEntity } from "../components";
import { ONT_MORTALITY, type RecoveredBody } from "../protocols";
import {
  DISEASE_MORTALITY_PROB_PER_DAY,
  DISEASE_SELF_RECOVERY_DAYS,
  DISEASE_MEDIC_RECOVERY_DAYS,
  isDayBoundary,
} from "./constants";

export interface DiseaseSystemOptions {
  ticksPerDay: number;
  mortalityProbPerDay?: number;
  selfRecoveryDays?: number;
  medicRecoveryDays?: number;
}

type SickEntity = HollowEntity & {
  id: number;
  beliefs: NonNullable<HollowEntity["beliefs"]>;
  disease: NonNullable<HollowEntity["disease"]>;
};

export class HollowDiseaseSystem implements System {
  private readonly world: World<HollowEntity>;
  private readonly bus: MessageBus;
  private readonly mortalityRng: Rng;

  readonly name = "HollowDiseaseSystem";

  private readonly ticksPerDay: number;
  private readonly mortalityProbPerDay: number;
  private readonly selfRecoveryDays: number;
  private readonly medicRecoveryDays: number;

  constructor(world: World<HollowEntity>, bus: MessageBus, mortalityRng: Rng, opts: DiseaseSystemOptions) {
    this.world = world;
    this.bus = bus;
    this.mortalityRng = mortalityRng;

    this.ticksPerDay = opts.ticksPerDay;
    this.mortalityProbPerDay = opts.mortalityProbPerDay ?? DISEASE_MORTALITY_PROB_PER_DAY;
    this.selfRecoveryDays = opts.selfRecoveryDays ?? DISEASE_SELF_RECOVERY_DAYS;
    this.medicRecoveryDays = opts.medicRecoveryDays ?? DISEASE_MEDIC_RECOVERY_DAYS;
  }

  run(ctx: SimContext): void {
    if (!isDayBoundary(ctx.tick, this.ticksPerDay)) return;

    const sick: SickEntity[] = [];
    for (const e of this.world.query("disease", "beliefs")) {
      if ((e as SickEntity).id === undefined) continue;
      sick.push(e as SickEntity);
    }
    sick.sort((a, b) => a.id - b.id);

    for (const entity of sick) {
      if (this.mortalityRng.nextFloat() < this.mortalityProbPerDay) {
        entity.beliefs.data.pendingDeathCause = "disease";
        continue;
      }
      entity.disease.sickDays += 1;
      const target = entity.disease.treated ? this.medicRecoveryDays : this.selfRecoveryDays;
      if (entity.disease.sickDays >= target) {
        const daysSick = entity.disease.sickDays;
        const treated = entity.disease.treated;
        this.world.removeComponent(entity, "disease");
        const body: RecoveredBody = { agentId: entity.id, treated, daysSick, tick: ctx.tick };
        this.emit(ONT_MORTALITY.RECOVERED, body as unknown as Record<string, unknown>, ctx.tick);
      }
    }
  }

  private emit(ontology: string, body: Record<string, unknown>, tick: number): void {
    this.bus.send({ performative: PERFORMATIVE.INFORM, ontology, sender: "world", recipient: "broadcast", body }, tick);
  }
}
