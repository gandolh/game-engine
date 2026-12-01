import type { BootedHollowSim } from "../sim-bootstrap";
import type { Chronicle, DeathsByCause } from "./chronicle";
import type { MetricsRow } from "./export";
import {
  readLivingAgents,
  meanPairwiseTrust,
  wealthGini,
  meanGenes,
  communityStats,
  sumSocialCounts,
  activeFeudCount,
  COOP_VERBS,
  ANTAG_VERBS,
} from "./metrics";

export class MetricsSampler {
  private prevSocialCounts: Readonly<Record<string, number>> = {};
  private prevBornCum = 0;
  private prevDeathsCause: DeathsByCause = { oldAge: 0, starvation: 0, violence: 0, disease: 0 };

  sample(sim: BootedHollowSim, chronicle: Chronicle, year: number): MetricsRow {
    const snap = sim.getSnapshot();
    const agents = readLivingAgents(sim);
    const deathsCause = chronicle.deathsByCause();

    const coopCum = sumSocialCounts(snap.socialCounts, COOP_VERBS);
    const antagCum = sumSocialCounts(snap.socialCounts, ANTAG_VERBS);
    const prevCoopCum = sumSocialCounts(this.prevSocialCounts, COOP_VERBS);
    const prevAntagCum = sumSocialCounts(this.prevSocialCounts, ANTAG_VERBS);

    const deathsCumNow = deathsCause.oldAge + deathsCause.starvation + deathsCause.violence + deathsCause.disease;
    const deathsCumPrev =
      this.prevDeathsCause.oldAge +
      this.prevDeathsCause.starvation +
      this.prevDeathsCause.violence +
      this.prevDeathsCause.disease;

    const community = communityStats(snap);

    const row: MetricsRow = {
      tick: snap.tick,
      year,
      population: snap.aliveCount,
      births_cum: snap.bornCount,
      births_window: snap.bornCount - this.prevBornCum,
      deaths_window: deathsCumNow - deathsCumPrev,
      deaths_oldAge_window: deathsCause.oldAge - this.prevDeathsCause.oldAge,
      deaths_starvation_window: deathsCause.starvation - this.prevDeathsCause.starvation,
      deaths_violence_window: deathsCause.violence - this.prevDeathsCause.violence,
      deaths_disease_window: deathsCause.disease - this.prevDeathsCause.disease,
      community_count: community.count,
      community_mean_size: community.meanSize,
      mean_pairwise_trust: meanPairwiseTrust(agents),
      wealth_gini: wealthGini(agents),
      coop_window: coopCum - prevCoopCum,
      antag_window: antagCum - prevAntagCum,
      feud_active_dyads: activeFeudCount(agents),
      genes: meanGenes(agents),
    };

    this.prevSocialCounts = snap.socialCounts;
    this.prevBornCum = snap.bornCount;
    this.prevDeathsCause = { ...deathsCause };

    return row;
  }
}
