import type { SimContext, System, MessageBus, With, World, Rng } from "@engine/core";
import { bodyOf } from "@engine/core";
import type { GameEntity, CropKind } from "../../components";
import { ONT_SIMULATION, PERFORMATIVE } from "../../protocols";
import { ONT_BOUNTY, type Bounty, type BountyPostedBody } from "../../protocols/bounty";

const CROPS: readonly CropKind[] = ["radish", "wheat", "pumpkin"];

const BOUNTY_CHANCE = 0.6;

export class NoticeBoardSystem implements System {
  private readonly world: World<GameEntity>;
  private readonly bus: MessageBus;

  readonly name = "NoticeBoardSystem";

  private lastDayProcessed = -1;
  private readonly bountyRng: Rng;

  constructor(world: World<GameEntity>, bus: MessageBus, rng: Rng) {
    this.world = world;
    this.bus = bus;

    this.bountyRng = rng.fork("bounty");
  }

  run(ctx: SimContext): void {
    const board = this.findBoard();
    if (!board) return;

    let newDay: number | null = null;
    for (const msg of board.inbox.messages) {
      const dayStart = bodyOf(msg, ONT_SIMULATION.DAY_START);
      if (dayStart !== null) {
        const day = dayStart.day;
        if (day > this.lastDayProcessed) newDay = day;
      }
    }
    if (newDay === null) return;
    this.lastDayProcessed = newDay;

    let bounty: Bounty | null = null;
    if (this.bountyRng.nextFloat() < BOUNTY_CHANCE) {
      const crop = this.bountyRng.pick(CROPS);
      const multiplier = Math.round((1.3 + this.bountyRng.range(0, 0.5)) * 10) / 10;
      const quantity = this.bountyRng.int(5, 16);
      bounty = { crop, multiplier, quantity, day: newDay };
    }

    board.noticeBoard.bountyText = bounty
      ? `Wanted: ${bounty.quantity} ${bounty.crop} @ ${bounty.multiplier}× price`
      : "No bounty today";

    const body: BountyPostedBody = { bounty };
    this.bus.send(
      {
        performative: PERFORMATIVE.INFORM,
        ontology: ONT_BOUNTY.POSTED,
        sender: "world",
        recipient: "broadcast",
        body: body as unknown as Record<string, unknown>,
      },
      ctx.tick,
    );
  }

  private findBoard(): With<GameEntity, "noticeBoard" | "inbox"> | undefined {
    for (const e of this.world.query("noticeBoard", "inbox")) return e;
    return undefined;
  }
}
