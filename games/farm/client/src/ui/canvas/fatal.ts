import { EDG } from "@engine/core";
import { label, panel } from "@engine/ui";
import type { ContainerNode, LabelNode } from "@engine/ui";

export interface FatalScreenState {
  error: unknown;
}

export interface FatalScreen {
  readonly root: ContainerNode;
  refresh(state: FatalScreenState): boolean;
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function createFatalScreen(): FatalScreen {
  const messageLbl = label("Failed to boot: ", { color: EDG.red });

  const root = panel({ direction: "column", align: "center", padding: 24 }, [messageLbl]);

  let changed = false;
  let firstRefresh = true;

  function setText(lbl: LabelNode, text: string): void {
    if (lbl.text !== text) {
      lbl.text = text;
      changed = true;
    }
  }

  function refresh(state: FatalScreenState): boolean {
    changed = false;
    setText(messageLbl, `Failed to boot: ${messageOf(state.error)}`);
    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  return { root, refresh };
}
