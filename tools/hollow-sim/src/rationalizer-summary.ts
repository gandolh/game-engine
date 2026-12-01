import { ONT_RATIONALIZE } from "@hollow/sim-core/observe";
import type { ChronicleEvent, RationalizeDecisionBody } from "@hollow/sim-core/observe";

export interface RationalizerRunSummary {
  readonly consultations: number;
  readonly adopted: number;
  readonly keptDefault: number;
  readonly declined: number;
  readonly rejected: number;
  readonly reasons: readonly (readonly [string, number])[];
  readonly medianLagTicks: number;
  readonly adoptionPct: number;
  readonly bySite: readonly SiteSummary[];
}

export interface SiteSummary {
  readonly site: string;
  readonly consultations: number;
  readonly adopted: number;
  readonly rejected: number;
  readonly reasons: readonly (readonly [string, number])[];
  readonly medianLagTicks: number;
  readonly adoptionPct: number;
}

const SITE_ORDER = ["social", "governance-vote"] as const;

function reasonCounts(rows: readonly RationalizeDecisionBody[]): readonly (readonly [string, number])[] {
  const byReason = new Map<string, number>();
  for (const r of rows) {
    if (r.outcome === "rejected" && r.reason !== null) {
      byReason.set(r.reason, (byReason.get(r.reason) ?? 0) + 1);
    }
  }
  return [...byReason.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function medianLag(rows: readonly RationalizeDecisionBody[]): number {
  const lags = rows.map((r) => r.tick - r.requestTick).sort((a, b) => a - b);
  return lags[lags.length >> 1] ?? 0;
}

export function summarizeRationalizerDecisions(events: readonly ChronicleEvent[]): RationalizerRunSummary | null {
  const rows = events.filter(
    (e) => e.ontology === ONT_RATIONALIZE.DECISION,
  ) as readonly unknown[] as readonly RationalizeDecisionBody[];
  if (rows.length === 0) return null;

  const count = (outcome: string): number => rows.filter((r) => r.outcome === outcome).length;

  const bySite: SiteSummary[] = [];
  for (const site of SITE_ORDER) {
    const siteRows = rows.filter((r) => (r.site ?? "social") === site);
    if (siteRows.length === 0) continue;
    const siteAdopted = siteRows.filter((r) => r.outcome === "adopted").length;
    bySite.push({
      site,
      consultations: siteRows.length,
      adopted: siteAdopted,
      rejected: siteRows.filter((r) => r.outcome === "rejected").length,
      reasons: reasonCounts(siteRows),
      medianLagTicks: medianLag(siteRows),
      adoptionPct: (siteAdopted / siteRows.length) * 100,
    });
  }

  const adopted = count("adopted");
  return {
    consultations: rows.length,
    adopted,
    keptDefault: count("kept-default"),
    declined: count("declined"),
    rejected: count("rejected"),
    reasons: reasonCounts(rows),
    medianLagTicks: medianLag(rows),
    adoptionPct: (adopted / rows.length) * 100,
    bySite,
  };
}

export function formatRationalizerSummary(s: RationalizerRunSummary): readonly string[] {
  const reasonText = s.reasons.map(([r, n]) => `${r} ${String(n)}`).join(", ");
  const lines = [
    `  rationalizer — ${String(s.consultations)} consultation(s), ${String(s.adopted)} adopted (${s.adoptionPct.toFixed(1)}%)`,
    `    kept-default ${String(s.keptDefault)}, declined ${String(s.declined)}, rejected ${String(s.rejected)}` +
      (reasonText === "" ? "" : ` (${reasonText})`),
    `    median answer-lag: ${String(s.medianLagTicks)} tick(s)`,
  ];
  if (s.bySite.length > 1) {
    for (const site of s.bySite) {
      const reasons = site.reasons.map(([r, n]) => `${r} ${String(n)}`).join(", ");
      lines.push(
        `    ${site.site}: ${String(site.consultations)} consultation(s), ${String(site.adopted)} adopted ` +
          `(${site.adoptionPct.toFixed(1)}%), rejected ${String(site.rejected)}` +
          (reasons === "" ? "" : ` (${reasons})`) +
          `, median lag ${String(site.medianLagTicks)} tick(s)`,
      );
    }
  }
  if (s.adopted === 0) {
    lines.push("    NOTE: 0 adopted — this run's world is identical to RATIONALIZER=off.");
  }
  return lines;
}
