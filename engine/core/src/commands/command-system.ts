import type { System, SimContext } from "../sim/scheduler";
import type { Command, CommandQueue } from "./command-queue";

export type CommandHandler<C extends Command = Command> = (cmd: C, ctx: SimContext) => void;

export class CommandSystem<C extends Command = Command> implements System {
  private readonly queue: CommandQueue<C>;

  readonly name = "CommandSystem";

  private readonly handlers = new Map<string, CommandHandler<Command>>();

  constructor(queue: CommandQueue<C>) {
    this.queue = queue;
  }

  /**
   * Register a handler for a specific command type.
   * Only one handler per type; calling again replaces the previous one.
   */
  register<T extends C["type"]>(type: T, handler: CommandHandler<Extract<C, { type: T }>>): this {
    this.handlers.set(type, handler as CommandHandler<Command>);
    return this;
  }

  run(ctx: SimContext): void {
    const batch = this.queue.drain();
    for (const cmd of batch) {
      const handler = this.handlers.get(cmd.type);
      if (handler !== undefined) {
        handler(cmd, ctx);
      }
    }
  }
}
