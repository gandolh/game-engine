import type { SimContext, System, World, MessageBus } from "@engine/core";
import { PERFORMATIVE } from "@engine/core/agent";
import type { HollowEntity, Genome, JobRole } from "../components";
import { GOOD_FOOD, GOOD_MATERIALS } from "../economy";
import type { CommunityRegistry, Community } from "../community";
import { ONT_JOBS } from "../protocols";
import {
  JOBS_ASSIGN_INTERVAL_TICKS,
  ASSIGNABLE_JOB_ROLES,
  ROLE_CRAFTER_MATERIAL_WEIGHT,
  ROLE_CRAFTER_CURIOSITY_WEIGHT,
  ROLE_TEACHER_CURIOSITY_WEIGHT,
  ROLE_TEACHER_SOCIABILITY_WEIGHT,
  ROLE_CARETAKER_LOYALTY_WEIGHT,
  ROLE_CARETAKER_SOCIABILITY_WEIGHT,
  ROLE_GRAVEDIGGER_INDUSTRIOUSNESS_WEIGHT,
  ROLE_GRAVEDIGGER_LOYALTY_WEIGHT,
  ROLE_MEDIC_CURIOSITY_WEIGHT,
  ROLE_MEDIC_LOYALTY_WEIGHT,
  ROLE_CARE_FIT_SCALE,
  JOBS_DEMAND_PERCAPITA_TARGET,
  JOBS_DEMAND_BIAS_WEIGHT,
  JOBS_CORPSE_DEMAND_TARGET,
  JOBS_SICK_DEMAND_TARGET,
  JOBS_GRAVEDIGGER_DEMAND_BIAS_WEIGHT,
  JOBS_MEDIC_DEMAND_BIAS_WEIGHT,
} from "./constants";

export interface JobAssignmentSystemOptions {
  intervalTicks?: number;
}

type JobsEntity = HollowEntity & {
  id: number;
  genome: NonNullable<HollowEntity["genome"]>;
  occupation: NonNullable<HollowEntity["occupation"]>;
  communityId: number | null;
};

interface Demand {
  readonly food: number;
  readonly material: number;
}

interface CareDemand {
  readonly gravedigger: number;
  readonly medic: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export class HollowJobAssignmentSystem implements System {
  private readonly world: World<HollowEntity>;
  private readonly communities: CommunityRegistry;
  private readonly bus: MessageBus;

  readonly name = "HollowJobAssignmentSystem";

  private readonly intervalTicks: number;

  constructor(
    world: World<HollowEntity>,
    communities: CommunityRegistry,
    bus: MessageBus,
    opts: JobAssignmentSystemOptions = {},
  ) {
    this.world = world;
    this.communities = communities;
    this.bus = bus;

    this.intervalTicks = opts.intervalTicks ?? JOBS_ASSIGN_INTERVAL_TICKS;
  }

  run(ctx: SimContext): void {
    if (ctx.tick % this.intervalTicks !== 0) return;

    const byId = new Map<number, JobsEntity>();
    for (const e of this.world.query("genome", "occupation", "communityId")) {
      byId.set((e as JobsEntity).id, e as JobsEntity);
    }

    const careDemand = this.computeCareDemand();

    const demandByCommunity = new Map<number, Demand>();
    for (const community of this.communities.all()) {
      if (community.leaderId == null) continue;
      demandByCommunity.set(community.id, this.computeDemand(community));
    }

    const ids = [...byId.keys()].sort((a, b) => a - b);
    for (const id of ids) {
      const member = byId.get(id);
      if (!member) continue;
      const communityId = member.communityId;
      const demand = communityId != null ? demandByCommunity.get(communityId) : undefined;
      const newRole = this.pickRole(member.genome, demand, careDemand);
      const oldRole = member.occupation.role;
      if (newRole === oldRole) continue;
      member.occupation.role = newRole;
      this.emit(ONT_JOBS.ROLE_CHANGED, { agentId: id, communityId, oldRole, newRole, tick: ctx.tick }, ctx.tick);
    }
  }

  private computeDemand(community: Community): Demand {
    const memberCount = Math.max(community.members.length, 1);
    const foodPerCapita = (community.stockpile[GOOD_FOOD] ?? 0) / memberCount;
    const materialPerCapita = (community.stockpile[GOOD_MATERIALS] ?? 0) / memberCount;
    return {
      food: clamp(1 - foodPerCapita / JOBS_DEMAND_PERCAPITA_TARGET, 0, 1),
      material: clamp(1 - materialPerCapita / JOBS_DEMAND_PERCAPITA_TARGET, 0, 1),
    };
  }

  private computeCareDemand(): CareDemand {
    let corpseCount = 0;
    for (const _e of this.world.query("corpse")) corpseCount++;
    let sickCount = 0;
    for (const _e of this.world.query("disease")) sickCount++;
    return {
      gravedigger: clamp(corpseCount / JOBS_CORPSE_DEMAND_TARGET, 0, 1),
      medic: clamp(sickCount / JOBS_SICK_DEMAND_TARGET, 0, 1),
    };
  }

  private roleFit(genome: Genome, role: JobRole): number {
    const foodApt = genome.aptitude["food"] ?? 0.5;
    const materialApt = genome.aptitude["material"] ?? 0.5;
    const loyalty = genome.behavior["loyalty"] ?? 0.5;
    const sociability = genome.behavior["sociability"] ?? 0.5;
    const curiosity = genome.behavior["curiosity"] ?? 0.5;
    const industriousness = genome.behavior["industriousness"] ?? 0.5;
    switch (role) {
      case "food-gatherer":
        return foodApt;
      case "material-gatherer":
        return materialApt;
      case "crafter":
        return ROLE_CRAFTER_MATERIAL_WEIGHT * materialApt + ROLE_CRAFTER_CURIOSITY_WEIGHT * curiosity;
      case "teacher":
        return ROLE_TEACHER_CURIOSITY_WEIGHT * curiosity + ROLE_TEACHER_SOCIABILITY_WEIGHT * sociability;
      case "caretaker":
        return ROLE_CARETAKER_LOYALTY_WEIGHT * loyalty + ROLE_CARETAKER_SOCIABILITY_WEIGHT * sociability;
      case "grave-digger":
        return (
          ROLE_CARE_FIT_SCALE *
          (ROLE_GRAVEDIGGER_INDUSTRIOUSNESS_WEIGHT * industriousness + ROLE_GRAVEDIGGER_LOYALTY_WEIGHT * loyalty)
        );
      case "medic":
        return ROLE_CARE_FIT_SCALE * (ROLE_MEDIC_CURIOSITY_WEIGHT * curiosity + ROLE_MEDIC_LOYALTY_WEIGHT * loyalty);
      case "unassigned":
        return -Infinity;
    }
  }

  private pickRole(genome: Genome, demand: Demand | undefined, care: CareDemand): JobRole {
    let best: JobRole = ASSIGNABLE_JOB_ROLES[0]!;
    let bestScore = -Infinity;
    for (const role of ASSIGNABLE_JOB_ROLES) {
      let score = this.roleFit(genome, role);
      if (demand) {
        if (role === "food-gatherer") score += JOBS_DEMAND_BIAS_WEIGHT * demand.food;
        else if (role === "material-gatherer") score += JOBS_DEMAND_BIAS_WEIGHT * demand.material;
      }
      if (role === "grave-digger") score += JOBS_GRAVEDIGGER_DEMAND_BIAS_WEIGHT * care.gravedigger;
      else if (role === "medic") score += JOBS_MEDIC_DEMAND_BIAS_WEIGHT * care.medic;
      if (score > bestScore) {
        bestScore = score;
        best = role;
      }
    }
    return best;
  }

  private emit(ontology: string, body: Record<string, unknown>, tick: number): void {
    this.bus.send({ performative: PERFORMATIVE.INFORM, ontology, sender: "world", recipient: "broadcast", body }, tick);
  }
}
