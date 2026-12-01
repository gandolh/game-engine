import { CITADEL_PAL as EDG } from "../render/citadel-palette";
import { box, label, panel } from "@engine/ui";
import type { ContainerNode, LabelNode } from "@engine/ui";

export interface SiegeHudState {
  threatLevel: number;
  nextRaidDay: number;
  defensiveStrength: number;
  keepPresent: boolean;
  keepSacked: boolean;
  activeFires: number;
  outbreakActive: boolean;
  sickVillagers: number;
  modeText: string;
}

export interface SiegeHud {
  readonly root: ContainerNode;
  refresh(state: SiegeHudState): boolean;
}

function threatColor(threatLevel: number): string {
  return threatLevel >= 60 ? EDG.red : threatLevel >= 30 ? EDG.gold : EDG.green;
}

export function createSiegeHud(): SiegeHud {
  const threatLbl = label("Threat: 0", { color: threatColor(0) });
  const defenseLbl = label("Defense: 0", { color: EDG.cyan });
  const keepLbl = label("Keep: none", { color: EDG.steel });
  const fireLbl = label("Fire: none", { color: EDG.steel });
  const diseaseLbl = label("Disease: none", { color: EDG.steel });
  const modeLbl = label("Mode: None", { color: EDG.yellow });

  const statusGroup = box({ direction: "row", gap: 10, align: "center" }, [
    label("Status"),
    threatLbl,
    defenseLbl,
    keepLbl,
  ]);
  const hazardGroup = box({ direction: "row", gap: 10, align: "center" }, [label("Hazards"), fireLbl, diseaseLbl]);
  const root = panel({ direction: "row", gap: 16, align: "center" }, [statusGroup, hazardGroup, modeLbl]);

  let changed = false;
  let firstRefresh = true;

  function setText(lbl: LabelNode, text: string): void {
    if (lbl.text !== text) {
      lbl.text = text;
      changed = true;
    }
  }
  function setColor(lbl: LabelNode, color: string): void {
    if (lbl.color !== color) lbl.color = color;
  }

  function refresh(state: SiegeHudState): boolean {
    changed = false;

    setText(
      threatLbl,
      `Threat: ${state.threatLevel}` + (state.nextRaidDay >= 0 ? ` (next ~d${state.nextRaidDay + 1})` : ""),
    );
    setColor(threatLbl, threatColor(state.threatLevel));

    setText(defenseLbl, `Defense: ${state.defensiveStrength}`);

    if (state.keepSacked) {
      setText(keepLbl, "KEEP SACKED");
      setColor(keepLbl, EDG.red);
    } else if (state.keepPresent) {
      setText(keepLbl, "Keep: standing");
      setColor(keepLbl, EDG.green);
    } else {
      setText(keepLbl, "Keep: none");
      setColor(keepLbl, EDG.steel);
    }

    if (state.activeFires > 0) {
      setText(fireLbl, `Fire: ${state.activeFires} building(s) burning!`);
      setColor(fireLbl, EDG.gold);
    } else {
      setText(fireLbl, "Fire: none");
      setColor(fireLbl, EDG.steel);
    }

    if (state.outbreakActive) {
      setText(diseaseLbl, `Disease: ${state.sickVillagers} sick!`);
      setColor(diseaseLbl, EDG.mauve);
    } else {
      setText(diseaseLbl, "Disease: none");
      setColor(diseaseLbl, EDG.steel);
    }

    setText(modeLbl, state.modeText);

    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  return { root, refresh };
}
