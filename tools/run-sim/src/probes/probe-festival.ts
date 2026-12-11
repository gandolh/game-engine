import { bootstrapSim, leaderboard } from "@farm/sim-core/sim-bootstrap";
import { festivalPodiumTile } from "@farm/sim-core/agents/watering/shared";
import { isWithinReach } from "@farm/sim-core/systems/proximity";
import { festivalForDay, festivalStartDayForDay } from "@farm/sim-core/protocols/festival";
import { regionAt } from "@farm/sim-core/world/regions";
import { makePathfinder } from "../pathfinder";

const SEEDS = process.env["SEED"] !== undefined ? [Number(process.env["SEED"])] : [0xc0ffee, 1, 42];
const TICKS_PER_DAY = 1200;
const MAX_DAYS = 100;
const SAMPLE_EVERY = 50;

const FESTIVAL_REGION = "village";

async function runSeed(seed: number): Promise<void> {
  const { world, scheduler } = bootstrapSim({
    seed,
    ticksPerDay: TICKS_PER_DAY,
    maxDays: MAX_DAYS,
    pathfinder: await makePathfinder(),
  });

  const podium = festivalPodiumTile();
  const totalTicks = MAX_DAYS * TICKS_PER_DAY;

  const maxSimul = new Map<number, number>();
  const cumVisited = new Map<number, Set<number>>();
  const cumReached = new Map<number, Set<number>>();

  const dailyWealth = new Map<number, number>();

  for (let tick = 0; tick < totalTicks; tick++) {
    scheduler.tick({ tick });
    const day = Math.floor(tick / TICKS_PER_DAY);

    if (festivalForDay(day) !== null && tick % SAMPLE_EVERY === 0) {
      const start = festivalStartDayForDay(day);
      if (start === null) throw new Error(`probe-festival: festival day ${day} has no start day`);
      let visited = cumVisited.get(start);
      let reached = cumReached.get(start);
      if (visited === undefined || reached === undefined) {
        visited = new Set();
        reached = new Set();
        cumVisited.set(start, visited);
        cumReached.set(start, reached);
      }
      let simul = 0;
      for (const f of world.query("farmer", "personality")) {
        if (f.personality.kind === "pip" || !f.transform || f.id === undefined) continue;
        const inRegion = regionAt(Math.round(f.transform.x), Math.round(f.transform.y)) === FESTIVAL_REGION;
        if (inRegion) {
          simul++;
          visited.add(f.id);
        }
        if (isWithinReach(f.transform, podium.x, podium.y)) reached.add(f.id);
      }
      if (simul > (maxSimul.get(start) ?? 0)) maxSimul.set(start, simul);
    }

    if (tick % TICKS_PER_DAY === TICKS_PER_DAY - 1) {
      const board = leaderboard(world);
      let total = 0;
      for (const f of world.query("farmer", "personality")) {
        if (f.personality.kind === "pip") continue;
        total += board.find((r) => r.id === f.id)?.totalValue ?? 0;
      }
      dailyWealth.set(day, total);
    }
  }

  const starts = [...maxSimul.keys()].sort((a, b) => a - b);
  const windowDays = (start: number): number[] => {
    const days: number[] = [];
    for (let d = start; festivalForDay(d) !== null; d++) days.push(d);
    return days;
  };

  console.log(`\n================= SEED 0x${seed.toString(16)} =================`);
  let majorityVisited = 0;
  for (const start of starts) {
    const visited = cumVisited.get(start)?.size ?? 0;
    const reached = cumReached.get(start)?.size ?? 0;
    const simul = maxSimul.get(start) ?? 0;
    const isMajority = visited > 10;
    if (isMajority) majorityVisited++;
    console.log(
      `  festival ${String(start).padStart(3)} (days ${windowDays(start).join(",")}): ` +
        `maxSimultaneous=${simul}/20  cumulativeVisited=${visited}/20  cumulativeReachedPodium=${reached}/20` +
        `  ${isMajority ? "MAJORITY visited" : "minority"}`,
    );
  }
  console.log(`  --- festivals with a cumulative-visited majority: ${majorityVisited}/${starts.length}`);

  console.log(`  --- output-dip check (mean daily wealth gain: festival window vs surrounding non-festival days):`);
  for (const start of starts) {
    const days = windowDays(start);
    const windowGains = days.map((d) => (dailyWealth.get(d) ?? 0) - (dailyWealth.get(d - 1) ?? 0));
    const avgWindow = windowGains.reduce((a, b) => a + b, 0) / windowGains.length;
    const lastDay = days.at(-1);
    if (lastDay === undefined) throw new Error(`probe-festival: the festival starting on day ${start} has no days`);
    const neighborDays = [start - 3, start - 2, start - 1, lastDay + 1, lastDay + 2, lastDay + 3].filter(
      (x) => x >= 1 && x <= MAX_DAYS - 1 && festivalForDay(x) === null,
    );
    const neighborGains = neighborDays.map((x) => (dailyWealth.get(x) ?? 0) - (dailyWealth.get(x - 1) ?? 0));
    const avgNeighbor = neighborGains.length > 0 ? neighborGains.reduce((a, b) => a + b, 0) / neighborGains.length : 0;
    const dipPct = avgNeighbor !== 0 ? ((avgNeighbor - avgWindow) / Math.abs(avgNeighbor)) * 100 : 0;
    console.log(
      `      festival ${String(start).padStart(3)} (days ${days.join(",")}): ` +
        `mean-window-gain=${avgWindow.toFixed(1)}g  avg-neighbor-gain=${avgNeighbor.toFixed(1)}g  dip=${dipPct.toFixed(1)}%`,
    );
  }
}

for (const s of SEEDS) await runSeed(s);
