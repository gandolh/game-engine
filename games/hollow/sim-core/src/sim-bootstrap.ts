import { MessageBus, Scheduler, World, createRng, type Rng } from "@engine/core";
import { createNeedsDecaySystem } from "@engine/core/agent";
import type { HollowEntity } from "./components";
import { spawnPopulation } from "./population";
import { ResourceWorld, createResourceRegenSystem } from "./world";
import { HollowPerceiveSystem } from "./systems/perceive";
import { HollowDeliberateSystem } from "./systems/deliberate";
import { HollowActSystem } from "./systems/act";
import {
  DEFAULT_FOOD_NODE_COUNT,
  DEFAULT_MATERIAL_NODE_COUNT,
  DEFAULT_POPULATION,
  FOOD_NODE_MAX_STOCK,
  FOOD_NODE_REGEN_PER_TICK,
  MATERIAL_NODE_MAX_STOCK,
  MATERIAL_NODE_REGEN_PER_TICK,
} from "./economy";
import {
  CommunityRegistry,
  HollowTrustAccrualSystem,
  HollowCommunitySystem,
  HollowBelongingSystem,
  TRUST_PROXIMITY_DELTA,
  TRUST_SHARED_NODE_DELTA,
  TRUST_DECAY_TOWARD_NEUTRAL_RATE,
  TRUST_GATHERING_DELTA,
  COMMUNITY_CHECK_INTERVAL_TICKS,
  COMMUNITY_MIN_SIZE,
  COMMUNITY_MIN_MEMBERS,
  COMMUNITY_MIN_DENSITY,
  COMMUNITY_TRUST_THRESHOLD,
  COMMUNITY_JOIN_TRUST_THRESHOLD,
  COMMUNITY_LEAVE_TRUST_THRESHOLD,
  COMMUNITY_MERGE_CROSS_TRUST_THRESHOLD,
  COMMUNITY_MERGE_TERRITORY_RADIUS,
  BELONGING_ATTENDANCE_REPLENISH_PER_TICK,
  BELONGING_ABSENCE_DECAY_PER_TICK,
} from "./community";
import {
  HouseholdRegistry,
  HollowPairBondSystem,
  HollowReproductionSystem,
  HollowLifecycleSystem,
  STAGE_CHILD_ADULT_TICKS,
  STAGE_ADULT_ELDER_TICKS,
  OLD_AGE_HAZARD_BASE,
  OLD_AGE_HAZARD_PER_TICK,
  OLD_AGE_HAZARD_MAX,
  PAIRBOND_TRUST_THRESHOLD,
  PAIRBOND_COMPAT_THRESHOLD,
  PAIRBOND_PROXIMITY_TILES,
  BIRTH_WINDOW_TICKS,
  BIRTH_CHANCE,
  BIRTH_FOOD_SECURITY_FRACTION,
  BIRTH_PERCAPITA_FOOD_TARGET,
  GESTATION_TICKS,
} from "./family";
import { LineageRegistry } from "./lineage";
import { ONT_FAMILY, ONT_SOCIAL, ONT_MORTALITY, type Shock, type Intervention } from "./protocols";
import {
  HollowDiseaseSystem,
  HollowCorpseSystem,
  HollowCareActSystem,
  STARVATION_DEATH_DAYS,
  CORPSE_ROT_DELAY_DAYS,
  DISEASE_SPREAD_RADIUS,
  DISEASE_INFECT_PROB_PER_TICK,
  DISEASE_MORTALITY_PROB_PER_DAY,
  DISEASE_SELF_RECOVERY_DAYS,
  DISEASE_MEDIC_RECOVERY_DAYS,
  MEDIC_MAX_TREATMENTS_PER_DAY,
  daysToTicks,
} from "./mortality";
import {
  HollowSocialActSystem,
  HollowSocialWitnessSystem,
  STEAL_DETECTION_PROB,
  ATTACK_LETHALITY_PROB,
  SABOTAGE_DETECTION_PROB,
  HollowFeudSystem,
  FEUD_MAX,
  FEUD_INCREMENT_ATTACK,
  FEUD_INCREMENT_SABOTAGE,
  FEUD_INCREMENT_STEAL,
  FEUD_INCREMENT_RUMOR,
  FEUD_DECAY_PER_TICK,
  FEUD_RECONCILE_REDUCTION,
  FEUD_START_THRESHOLD,
  FEUD_RECONCILE_THRESHOLD,
} from "./social";
import { HollowShockSystem } from "./shock";
import {
  HollowGovernanceSystem,
  GOVERNANCE_INTERVAL_TICKS,
  STANDING_CONTRIBUTION_WEIGHT,
  STANDING_HELP_WEIGHT,
  STANDING_TRUST_WEIGHT,
  STANDING_TENURE_WEIGHT,
  NORM_VOTE_STEP,
  LEADER_VOTE_WEIGHT_MULTIPLIER,
  SANCTION_EXCLUSION_SEVERITY_THRESHOLD,
  NORM_CLASH_THRESHOLD,
} from "./governance";
import { HollowJobAssignmentSystem, JOBS_ASSIGN_INTERVAL_TICKS } from "./jobs";
import { getSnapshot as buildSnapshot } from "./snapshot-builder";
import { RationalizerSeam, type Rationalizer, type RationalizerSeamOptions } from "./rationalize";

export type { HollowEntity } from "./components";

export interface HollowSimOptions {
  seed: number;
  ticksPerDay: number;

  population?: number;

  foodNodeCount?: number;
  materialNodeCount?: number;
  foodNodeMaxStock?: number;
  foodNodeRegenPerTick?: number;
  materialNodeMaxStock?: number;
  materialNodeRegenPerTick?: number;

  trustProximityDelta?: number;
  trustSharedNodeDelta?: number;
  trustDecayRate?: number;
  trustGatheringDelta?: number;
  communityCheckIntervalTicks?: number;
  communityMinSize?: number;
  communityMinMembers?: number;
  communityMinDensity?: number;
  communityTrustThreshold?: number;
  communityJoinTrustThreshold?: number;
  communityLeaveTrustThreshold?: number;
  communityMergeCrossTrustThreshold?: number;
  communityMergeTerritoryRadius?: number;
  belongingAttendanceReplenishPerTick?: number;
  belongingAbsenceDecayPerTick?: number;

  childAdultTicks?: number;
  adultElderTicks?: number;
  oldAgeHazardBase?: number;
  oldAgeHazardPerTick?: number;
  oldAgeHazardMax?: number;
  starvationDeathTicks?: number;
  pairbondTrustThreshold?: number;
  pairbondCompatThreshold?: number;
  pairbondProximityTiles?: number;
  birthWindowTicks?: number;
  birthChance?: number;
  birthFoodSecurityFraction?: number;
  birthPerCapitaFoodTarget?: number;
  gestationTicks?: number;

  stealDetectionProb?: number;
  attackLethalityProb?: number;
  sabotageDetectionProb?: number;

  governanceIntervalTicks?: number;
  governanceStandingContributionWeight?: number;
  governanceStandingHelpWeight?: number;
  governanceStandingTrustWeight?: number;
  governanceStandingTenureWeight?: number;
  governanceNormVoteStep?: number;
  governanceLeaderVoteWeightMultiplier?: number;
  governanceSanctionExclusionSeverityThreshold?: number;
  governanceNormClashThreshold?: number;

  jobsAssignIntervalTicks?: number;

  starvationDeathDays?: number;
  corpseRotDelayDays?: number;
  diseaseSpreadRadius?: number;
  diseaseInfectProbPerTick?: number;
  diseaseMortalityProbPerDay?: number;
  diseaseSelfRecoveryDays?: number;
  diseaseMedicRecoveryDays?: number;
  medicMaxTreatmentsPerDay?: number;

  feudMax?: number;
  feudIncrementAttack?: number;
  feudIncrementSabotage?: number;
  feudIncrementSteal?: number;
  feudIncrementRumor?: number;
  feudDecayPerTick?: number;
  feudReconcileReduction?: number;
  feudStartThreshold?: number;
  feudReconcileThreshold?: number;

  rationalizer?: Rationalizer;
  rationalizerOptions?: RationalizerSeamOptions;
}

export interface HollowAppearanceSnapshot {
  readonly height: number;
  readonly build: number;
  readonly skinTone: string;
  readonly hairTone: string;
}

export interface HollowAgentSnapshot {
  readonly id: number;
  readonly kind: string;
  readonly gx: number;
  readonly gy: number;
  readonly needs: Readonly<Record<string, number>>;
  readonly inventory: Readonly<Record<string, number>>;
  readonly starving: boolean;
  readonly communityId: number | null;
  readonly ageTicks: number;
  readonly stage: string;
  readonly householdId: number | null;
  readonly appearance: HollowAppearanceSnapshot;
  readonly action: string;
  readonly occupation: string;
  readonly diseased: boolean;
}

export interface HollowCorpseSnapshot {
  readonly id: number;
  readonly deceasedId: number;
  readonly gx: number;
  readonly gy: number;
  readonly buried: boolean;
  readonly rotting: boolean;
  readonly carriedBy: number | null;
}

export interface HollowResourceNodeSnapshot {
  readonly id: number;
  readonly kind: string;
  readonly gx: number;
  readonly gy: number;
  readonly stock: number;
  readonly maxStock: number;
}

export interface HollowCommunityNormsSnapshot {
  readonly shareRate: number;
  readonly cooperationExpectation: number;
  readonly admissionPolicy?: number;
}

export interface HollowCommunitySnapshot {
  readonly id: number;
  readonly members: readonly number[];
  readonly territory: readonly { readonly gx: number; readonly gy: number }[];
  readonly stockpile: Readonly<Record<string, number>>;
  readonly norms: HollowCommunityNormsSnapshot;
  readonly leaderId?: number | null;
}

export interface HollowSnapshot {
  readonly tick: number;
  readonly aliveCount: number;
  readonly agents: readonly HollowAgentSnapshot[];
  readonly resourceNodes: readonly HollowResourceNodeSnapshot[];
  readonly communities: readonly HollowCommunitySnapshot[];
  readonly bornCount: number;
  readonly diedCount: number;
  readonly householdCount: number;
  readonly socialCounts: Readonly<Record<string, number>>;
  readonly hearth?: { readonly gx: number; readonly gy: number };
  readonly corpses?: readonly HollowCorpseSnapshot[];
  readonly graveyard?: { readonly gx: number; readonly gy: number };
  readonly buriedCount?: number;
}

export interface BootedHollowSim {
  world: World<HollowEntity>;
  bus: MessageBus;
  scheduler: Scheduler;
  rng: Rng;
  resources: ResourceWorld;
  communities: CommunityRegistry;
  households: HouseholdRegistry;
  lineage: LineageRegistry;
  personaRng: Rng;
  rationalizer: RationalizerSeam | null;
  scheduleShock(shock: Shock): Intervention;
  loadInterventionLog(entries: readonly Intervention[]): void;
  readonly interventionLog: readonly Intervention[];
  readonly tickCount: number;
  tick(): void;
  getSnapshot(): HollowSnapshot;
}

export function bootstrapHollowSim(opts: HollowSimOptions): BootedHollowSim {
  const rng = createRng(opts.seed);
  const world = new World<HollowEntity>();
  const bus = new MessageBus();

  const resources = new ResourceWorld(rng, {
    foodNodeCount: opts.foodNodeCount ?? DEFAULT_FOOD_NODE_COUNT,
    materialNodeCount: opts.materialNodeCount ?? DEFAULT_MATERIAL_NODE_COUNT,
    foodNodeMaxStock: opts.foodNodeMaxStock ?? FOOD_NODE_MAX_STOCK,
    foodNodeRegenPerTick: opts.foodNodeRegenPerTick ?? FOOD_NODE_REGEN_PER_TICK,
    materialNodeMaxStock: opts.materialNodeMaxStock ?? MATERIAL_NODE_MAX_STOCK,
    materialNodeRegenPerTick: opts.materialNodeRegenPerTick ?? MATERIAL_NODE_REGEN_PER_TICK,
  });

  const communities = new CommunityRegistry();

  const households = new HouseholdRegistry();
  const lineage = new LineageRegistry();

  spawnPopulation(world, rng, {
    population: opts.population ?? DEFAULT_POPULATION,
    lineage,
    childAdultTicks: opts.childAdultTicks ?? STAGE_CHILD_ADULT_TICKS,
    adultElderTicks: opts.adultElderTicks ?? STAGE_ADULT_ELDER_TICKS,
  });

  const geneticsRng = rng.fork("genetics");
  const lifecycleRng = rng.fork("lifecycle");
  const reproductionRng = rng.fork("reproduction");

  const stealDetectionRng = rng.fork("steal-detection");
  const attackRng = rng.fork("attack");
  const sabotageDetectionRng = rng.fork("sabotage-detection");

  const personaRng = rng.fork("persona-authoring");
  const shockRng = rng.fork("shock");

  const diseaseSpreadRng = rng.fork("disease-spread");
  const diseaseMortalityRng = rng.fork("disease-mortality");

  let bornCount = 0;
  let diedCount = 0;
  bus.subscribeOntology(ONT_FAMILY.BIRTH, () => {
    bornCount++;
  });
  bus.subscribeOntology(ONT_FAMILY.DEATH, () => {
    diedCount++;
  });

  let buriedCount = 0;
  bus.subscribeOntology(ONT_MORTALITY.BURIED, () => {
    buriedCount++;
  });

  const socialCounts: Record<string, number> = {
    gift: 0,
    share: 0,
    help: 0,
    teach: 0,
    trade: 0,
    steal: 0,
    sabotage: 0,
    rumor: 0,
    attack: 0,
  };
  bus.subscribeOntology(ONT_SOCIAL.GIFT, () => {
    socialCounts["gift"]!++;
  });
  bus.subscribeOntology(ONT_SOCIAL.SHARE, () => {
    socialCounts["share"]!++;
  });
  bus.subscribeOntology(ONT_SOCIAL.HELP, () => {
    socialCounts["help"]!++;
  });
  bus.subscribeOntology(ONT_SOCIAL.TEACH, () => {
    socialCounts["teach"]!++;
  });
  bus.subscribeOntology(ONT_SOCIAL.TRADE, (msg) => {
    if (msg.body.accepted === true) socialCounts["trade"]!++;
  });
  bus.subscribeOntology(ONT_SOCIAL.STEAL, () => {
    socialCounts["steal"]!++;
  });
  bus.subscribeOntology(ONT_SOCIAL.SABOTAGE, () => {
    socialCounts["sabotage"]!++;
  });
  bus.subscribeOntology(ONT_SOCIAL.RUMOR, () => {
    socialCounts["rumor"]!++;
  });
  bus.subscribeOntology(ONT_SOCIAL.ATTACK, () => {
    socialCounts["attack"]!++;
  });

  const shockSystem = new HollowShockSystem(world, resources, bus, shockRng);

  const rationalizerSeam = opts.rationalizer
    ? new RationalizerSeam(opts.rationalizer, opts.rationalizerOptions ?? {})
    : undefined;

  const scheduler = new Scheduler();
  scheduler
    .stage("SHOCK")
    .add(shockSystem)
    .stage("PERCEIVE")
    .add(new HollowPerceiveSystem(world, bus))
    .add(new HollowSocialWitnessSystem(world, bus))
    .add(
      new HollowFeudSystem(world, bus, {
        feudMax: opts.feudMax ?? FEUD_MAX,
        feudIncrementAttack: opts.feudIncrementAttack ?? FEUD_INCREMENT_ATTACK,
        feudIncrementSabotage: opts.feudIncrementSabotage ?? FEUD_INCREMENT_SABOTAGE,
        feudIncrementSteal: opts.feudIncrementSteal ?? FEUD_INCREMENT_STEAL,
        feudIncrementRumor: opts.feudIncrementRumor ?? FEUD_INCREMENT_RUMOR,
        feudDecayPerTick: opts.feudDecayPerTick ?? FEUD_DECAY_PER_TICK,
        feudReconcileReduction: opts.feudReconcileReduction ?? FEUD_RECONCILE_REDUCTION,
        feudStartThreshold: opts.feudStartThreshold ?? FEUD_START_THRESHOLD,
        feudReconcileThreshold: opts.feudReconcileThreshold ?? FEUD_RECONCILE_THRESHOLD,
      }),
    )
    .stage("DELIBERATE")
    .add(
      new HollowDeliberateSystem(
        world,
        resources,
        communities,
        opts.ticksPerDay,
        opts.medicMaxTreatmentsPerDay ?? MEDIC_MAX_TREATMENTS_PER_DAY,
        rationalizerSeam,
      ),
    )
    .stage("ACT")
    .add(new HollowActSystem(world, resources))
    .add(
      new HollowSocialActSystem(
        world,
        resources,
        communities,
        bus,
        stealDetectionRng,
        attackRng,
        sabotageDetectionRng,
        {
          stealDetectionProb: opts.stealDetectionProb ?? STEAL_DETECTION_PROB,
          attackLethalityProb: opts.attackLethalityProb ?? ATTACK_LETHALITY_PROB,
          sabotageDetectionProb: opts.sabotageDetectionProb ?? SABOTAGE_DETECTION_PROB,
        },
      ),
    )
    .add(
      new HollowCareActSystem(world, bus, {
        ticksPerDay: opts.ticksPerDay,
        medicMaxTreatmentsPerDay: opts.medicMaxTreatmentsPerDay ?? MEDIC_MAX_TREATMENTS_PER_DAY,
      }),
    )
    .stage("TRUST-ACCRUAL")
    .add(
      new HollowTrustAccrualSystem(world, {
        proximityDelta: opts.trustProximityDelta ?? TRUST_PROXIMITY_DELTA,
        sharedNodeDelta: opts.trustSharedNodeDelta ?? TRUST_SHARED_NODE_DELTA,
        decayRate: opts.trustDecayRate ?? TRUST_DECAY_TOWARD_NEUTRAL_RATE,
        gatheringDelta: opts.trustGatheringDelta ?? TRUST_GATHERING_DELTA,
        ticksPerDay: opts.ticksPerDay,
      }),
    )
    .stage("GOVERNANCE")
    .add(
      new HollowGovernanceSystem(world, communities, bus, {
        intervalTicks: opts.governanceIntervalTicks ?? GOVERNANCE_INTERVAL_TICKS,
        standingContributionWeight: opts.governanceStandingContributionWeight ?? STANDING_CONTRIBUTION_WEIGHT,
        standingHelpWeight: opts.governanceStandingHelpWeight ?? STANDING_HELP_WEIGHT,
        standingTrustWeight: opts.governanceStandingTrustWeight ?? STANDING_TRUST_WEIGHT,
        standingTenureWeight: opts.governanceStandingTenureWeight ?? STANDING_TENURE_WEIGHT,
        normVoteStep: opts.governanceNormVoteStep ?? NORM_VOTE_STEP,
        leaderVoteWeightMultiplier: opts.governanceLeaderVoteWeightMultiplier ?? LEADER_VOTE_WEIGHT_MULTIPLIER,
        sanctionExclusionSeverityThreshold:
          opts.governanceSanctionExclusionSeverityThreshold ?? SANCTION_EXCLUSION_SEVERITY_THRESHOLD,
        normClashThreshold: opts.governanceNormClashThreshold ?? NORM_CLASH_THRESHOLD,
        rationalizer: rationalizerSeam ?? null,
      }),
    )
    .stage("JOBS")
    .add(
      new HollowJobAssignmentSystem(world, communities, bus, {
        intervalTicks: opts.jobsAssignIntervalTicks ?? JOBS_ASSIGN_INTERVAL_TICKS,
      }),
    )
    .stage("COMMUNITY")
    .add(
      new HollowCommunitySystem(world, communities, bus, {
        checkIntervalTicks: opts.communityCheckIntervalTicks ?? COMMUNITY_CHECK_INTERVAL_TICKS,
        minSize: opts.communityMinSize ?? COMMUNITY_MIN_SIZE,
        minMembers: opts.communityMinMembers ?? COMMUNITY_MIN_MEMBERS,
        minDensity: opts.communityMinDensity ?? COMMUNITY_MIN_DENSITY,
        trustThreshold: opts.communityTrustThreshold ?? COMMUNITY_TRUST_THRESHOLD,
        joinTrustThreshold: opts.communityJoinTrustThreshold ?? COMMUNITY_JOIN_TRUST_THRESHOLD,
        leaveTrustThreshold: opts.communityLeaveTrustThreshold ?? COMMUNITY_LEAVE_TRUST_THRESHOLD,
        mergeCrossTrustThreshold: opts.communityMergeCrossTrustThreshold ?? COMMUNITY_MERGE_CROSS_TRUST_THRESHOLD,
        mergeTerritoryRadius: opts.communityMergeTerritoryRadius ?? COMMUNITY_MERGE_TERRITORY_RADIUS,
      }),
    )
    .stage("BELONGING")
    .add(
      new HollowBelongingSystem(world, {
        attendanceReplenishPerTick: opts.belongingAttendanceReplenishPerTick ?? BELONGING_ATTENDANCE_REPLENISH_PER_TICK,
        absenceDecayPerTick: opts.belongingAbsenceDecayPerTick ?? BELONGING_ABSENCE_DECAY_PER_TICK,
        ticksPerDay: opts.ticksPerDay,
      }),
    )
    .stage("PAIRBOND")
    .add(
      new HollowPairBondSystem(world, bus, households, lineage, {
        trustThreshold: opts.pairbondTrustThreshold ?? PAIRBOND_TRUST_THRESHOLD,
        compatThreshold: opts.pairbondCompatThreshold ?? PAIRBOND_COMPAT_THRESHOLD,
        proximityTiles: opts.pairbondProximityTiles ?? PAIRBOND_PROXIMITY_TILES,
      }),
    )
    .stage("REPRODUCTION")
    .add(
      new HollowReproductionSystem(world, bus, households, lineage, resources, reproductionRng, geneticsRng, {
        birthWindowTicks: opts.birthWindowTicks ?? BIRTH_WINDOW_TICKS,
        birthChance: opts.birthChance ?? BIRTH_CHANCE,
        foodSecurityFraction: opts.birthFoodSecurityFraction ?? BIRTH_FOOD_SECURITY_FRACTION,
        perCapitaFoodTarget: opts.birthPerCapitaFoodTarget ?? BIRTH_PERCAPITA_FOOD_TARGET,
        gestationTicks: opts.gestationTicks ?? GESTATION_TICKS,
      }),
    )
    .stage("DISEASE")
    .add(
      new HollowDiseaseSystem(world, bus, diseaseMortalityRng, {
        ticksPerDay: opts.ticksPerDay,
        mortalityProbPerDay: opts.diseaseMortalityProbPerDay ?? DISEASE_MORTALITY_PROB_PER_DAY,
        selfRecoveryDays: opts.diseaseSelfRecoveryDays ?? DISEASE_SELF_RECOVERY_DAYS,
        medicRecoveryDays: opts.diseaseMedicRecoveryDays ?? DISEASE_MEDIC_RECOVERY_DAYS,
      }),
    )
    .stage("LIFECYCLE")
    .add(
      new HollowLifecycleSystem(world, bus, households, communities, lineage, lifecycleRng, {
        childAdultTicks: opts.childAdultTicks ?? STAGE_CHILD_ADULT_TICKS,
        adultElderTicks: opts.adultElderTicks ?? STAGE_ADULT_ELDER_TICKS,
        oldAgeHazardBase: opts.oldAgeHazardBase ?? OLD_AGE_HAZARD_BASE,
        oldAgeHazardPerTick: opts.oldAgeHazardPerTick ?? OLD_AGE_HAZARD_PER_TICK,
        oldAgeHazardMax: opts.oldAgeHazardMax ?? OLD_AGE_HAZARD_MAX,
        starvationDeathTicks:
          opts.starvationDeathTicks ?? daysToTicks(opts.starvationDeathDays ?? STARVATION_DEATH_DAYS, opts.ticksPerDay),
      }),
    )
    .stage("CORPSE")
    .add(
      new HollowCorpseSystem(world, bus, diseaseSpreadRng, {
        ticksPerDay: opts.ticksPerDay,
        rotDelayDays: opts.corpseRotDelayDays ?? CORPSE_ROT_DELAY_DAYS,
        spreadRadius: opts.diseaseSpreadRadius ?? DISEASE_SPREAD_RADIUS,
        infectProbPerTick: opts.diseaseInfectProbPerTick ?? DISEASE_INFECT_PROB_PER_TICK,
      }),
    )
    .stage("NEEDS-DECAY")
    .add(createNeedsDecaySystem(world, { component: "needs", needsOf: (a) => a.needs }))
    .stage("RESOURCE-REGEN")
    .add(createResourceRegenSystem(resources));

  let tickCount = 0;

  return {
    world,
    bus,
    scheduler,
    rng,
    resources,
    communities,
    households,
    lineage,
    personaRng,
    rationalizer: rationalizerSeam ?? null,
    scheduleShock(shock: Shock): Intervention {
      return shockSystem.schedule(shock, tickCount);
    },
    loadInterventionLog(entries: readonly Intervention[]): void {
      shockSystem.loadLog(entries, tickCount);
    },
    get interventionLog(): readonly Intervention[] {
      return shockSystem.interventionLog;
    },
    get tickCount(): number {
      return tickCount;
    },
    tick(): void {
      scheduler.tick({ tick: tickCount });
      bus.flush();
      bus.notifySubscribers();
      tickCount++;
    },
    getSnapshot(): HollowSnapshot {
      return buildSnapshot(
        world,
        resources,
        communities,
        households,
        bornCount,
        diedCount,
        buriedCount,
        socialCounts,
        tickCount,
      );
    },
  };
}
