import type { SimContext, System, World, MessageBus, Rng } from "@engine/core";
import { bodyOf } from "@engine/core";
import type { GameEntity, CropQuality } from "../../components";
import {
  ONT_SIMULATION,
  ONT_FESTIVAL,
  PERFORMATIVE,
  festivalForDay,
  festivalStartDayForDay,
  isFestivalStartDay,
  isFestivalLastDay,
  daysUntilFestival as daysUntilFestivalForDay,
  type FestivalDef,
  type FestivalAnnounceBody,
  type FestivalResultBody,
} from "../../protocols";
import { type Submission, QUALITY_RANK, rankSubmissions } from "./scoring";

export class FestivalSystem implements System {
  private readonly bus: MessageBus;
  private readonly world: World<GameEntity>;
  private readonly ticksPerDay: number;

  readonly name = "FestivalSystem";

  private readonly rng: Rng;
  private lastBeliefDay = -1;
  private readonly announced = new Set<number>();
  private readonly resolved = new Set<number>();

  private readonly submissions = new Map<number, Map<number, Submission>>();

  constructor(
    bus: MessageBus,
    world: World<GameEntity>,
    rng: Rng,

    ticksPerDay: number,
  ) {
    this.bus = bus;
    this.world = world;
    this.ticksPerDay = ticksPerDay;

    this.rng = rng.fork("festival");
  }

  run(ctx: SimContext): void {
    let newDay: number | null = null;
    for (const station of this.world.query("weatherStation", "inbox")) {
      for (const msg of station.inbox.messages) {
        const dayStart = bodyOf(msg, ONT_SIMULATION.DAY_START);
        if (dayStart !== null) {
          this.bus.markRead(ONT_SIMULATION.DAY_START);
          const day = dayStart.day;
          if (newDay === null || day > newDay) newDay = day;
        }
      }
    }

    if (newDay !== null) {
      const prevDay = newDay - 1;
      const prevFestival = festivalForDay(prevDay);
      if (prevFestival !== null && isFestivalLastDay(prevDay)) {
        const startDay = festivalStartDayForDay(prevDay) ?? prevDay;
        if (!this.resolved.has(startDay)) {
          this.resolved.add(startDay);
          this.resolveContest(prevFestival, startDay, ctx.tick);
          this.submissions.delete(startDay);
        }
      }

      const todays = festivalForDay(newDay);
      if (todays !== null && isFestivalStartDay(newDay) && !this.announced.has(newDay)) {
        this.announced.add(newDay);
        this.announce(todays, newDay, ctx.tick);
      }

      if (newDay !== this.lastBeliefDay) {
        this.lastBeliefDay = newDay;
        this.writeBeliefs(newDay, todays);
      }
    }

    const dayNow = Math.floor(ctx.tick / this.ticksPerDay);
    const todayFestival = festivalForDay(dayNow);
    if (todayFestival !== null) {
      this.captureSubmissions(dayNow, todayFestival.contestCrop);
    }
  }

  private captureSubmissions(day: number, crop: import("../../components").CropKind): void {
    const key = festivalStartDayForDay(day) ?? day;
    let dayMap = this.submissions.get(key);
    if (!dayMap) {
      dayMap = new Map<number, Submission>();
      this.submissions.set(key, dayMap);
    }
    for (const f of this.world.query("farmer", "inventory")) {
      if (f.id === undefined) continue;
      const total = f.inventory.crops[crop] ?? 0;
      if (total <= 0) continue;
      const q = f.inventory.cropQuality?.[crop];
      let bestQuality: CropQuality = "normal";
      let bestCount = total;
      if (q) {
        if (q.gold > 0) {
          bestQuality = "gold";
          bestCount = q.gold;
        } else if (q.silver > 0) {
          bestQuality = "silver";
          bestCount = q.silver;
        } else {
          bestQuality = "normal";
          bestCount = q.normal;
        }
      }
      const bestRank = QUALITY_RANK[bestQuality];
      const prev = dayMap.get(f.id);
      if (!prev || bestRank > prev.bestRank || (bestRank === prev.bestRank && bestCount > prev.bestCount)) {
        dayMap.set(f.id, { id: f.id, name: f.farmer.name, bestQuality, bestRank, bestCount });
      }
    }
  }

  private announce(festival: FestivalDef, day: number, tick: number): void {
    const body: FestivalAnnounceBody = {
      festivalId: festival.id,
      name: festival.name,
      day,
      contestCrop: festival.contestCrop,
      prize: festival.prize,
      priceSpike: festival.priceSpike,
    };
    this.bus.send(
      {
        performative: PERFORMATIVE.INFORM,
        ontology: ONT_FESTIVAL.ANNOUNCE,
        sender: "world",
        recipient: "broadcast",
        body: body as unknown as Record<string, unknown>,
      },
      tick,
    );
  }

  private writeBeliefs(day: number, todays: FestivalDef | null): void {
    const until = daysUntilFestivalForDay(day);
    const next = festivalForDay(day + until);
    for (const farmer of this.world.query("beliefs", "farmer")) {
      farmer.beliefs.data.festivalToday = todays
        ? {
            id: todays.id,
            name: todays.name,
            contestCrop: todays.contestCrop,
            prize: todays.prize,
            priceSpike: todays.priceSpike,
          }
        : null;
      farmer.beliefs.data.daysUntilFestival = until;
      farmer.beliefs.data.nextFestival = next
        ? {
            id: next.id,
            name: next.name,
            contestCrop: next.contestCrop,
            prize: next.prize,
            priceSpike: next.priceSpike,
            inDays: until,
          }
        : null;
      farmer.beliefs.revision += 1;
    }
  }

  private resolveContest(festival: FestivalDef, day: number, tick: number): void {
    const crop = festival.contestCrop;

    const dayMap = this.submissions.get(day);
    const entries: Submission[] = dayMap ? [...dayMap.values()] : [];

    const ranked = rankSubmissions(entries);
    const top = ranked[0];
    let winner: Submission | null = null;
    if (top !== undefined) {
      winner = top;

      const tied = ranked.filter((s) => s.bestRank === top.bestRank && s.bestCount === top.bestCount);
      if (tied.length > 1) {
        const pick = Math.min(tied.length - 1, Math.floor(this.rng.nextFloat() * tied.length));
        winner = tied[pick] ?? top;
      }
    }

    if (winner !== null) {
      for (const f of this.world.query("farmer", "inventory")) {
        if (f.id === winner.id) {
          f.inventory.gold += festival.prize;
          if (f.farmer) {
            f.farmer.festivalWins = (f.farmer.festivalWins ?? 0) + 1;
          }
          break;
        }
      }
    }

    const body: FestivalResultBody = {
      festivalId: festival.id,
      name: festival.name,
      day,
      contestCrop: crop,
      winnerId: winner?.id ?? null,
      winnerName: winner?.name ?? null,
      winnerQuality: winner?.bestQuality ?? null,
      prize: festival.prize,
      participants: entries.map((e) => e.id).sort((a, b) => a - b),
    };
    this.bus.send(
      {
        performative: PERFORMATIVE.INFORM,
        ontology: ONT_FESTIVAL.RESULT,
        sender: "world",
        recipient: "broadcast",
        body: body as unknown as Record<string, unknown>,
      },
      tick,
    );
  }
}
