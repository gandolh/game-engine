import type { Grade, NodeType, RunView } from "@mathquest/sim-core";
import type { Strings } from "../strings";

const SR_ONLY: Record<string, string> = {
  position: "absolute",
  width: "1px",
  height: "1px",
  margin: "-1px",
  padding: "0",
  border: "0",
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
};

export interface MapMirror {
  update(run: RunView, strings: Strings, order: readonly number[]): void;
  clear(): void;
  destroy(): void;
}

interface MirrorNode {
  readonly id: number;
  readonly type: NodeType;
  readonly grade: Grade;
  readonly zoneIndex: number;
}

function resolve(run: RunView, order: readonly number[]): MirrorNode[] {
  const byId = new Map(run.map.nodes.map((n) => [n.id, n]));
  const out: MirrorNode[] = [];
  for (const id of order) {
    const n = byId.get(id);
    if (n === undefined) continue;
    out.push({ id: n.id, type: n.type, grade: n.grade, zoneIndex: n.zone });
  }
  return out;
}

export function createMapMirror(mount: HTMLElement, onChoose: (nodeId: number) => void): MapMirror {
  const doc = mount.ownerDocument;
  const region = doc.createElement("section");
  for (const [k, v] of Object.entries(SR_ONLY)) {
    (region.style as unknown as Record<string, string>)[k] = v;
  }
  region.setAttribute("role", "region");

  const heading = doc.createElement("h2");
  const status = doc.createElement("p");
  const instructions = doc.createElement("p");
  const list = doc.createElement("ul");
  list.setAttribute("aria-live", "polite");
  region.append(heading, status, instructions, list);
  mount.appendChild(region);

  let renderedKey = "";

  function update(run: RunView, strings: Strings, order: readonly number[]): void {
    const nodes = resolve(run, order);
    const key = [
      strings.mapMirrorLabel,
      run.level,
      run.warriorHp,
      run.warriorMaxHp,
      run.visitedIds.length,
      ...nodes.map((n) => `${String(n.id)}:${n.type}:${String(n.grade)}:${String(n.zoneIndex)}`),
    ].join("|");
    if (key === renderedKey) return;
    renderedKey = key;

    region.setAttribute("aria-label", strings.mapMirrorLabel);
    heading.textContent = strings.mapMirrorLabel;
    status.textContent = strings.mapMirrorStatus(run.level, run.warriorHp, run.warriorMaxHp, run.visitedIds.length);
    instructions.textContent = strings.mapMirrorInstructions(nodes.length);

    list.textContent = "";
    if (nodes.length === 0) {
      const li = doc.createElement("li");
      li.textContent = strings.mapMirrorNone;
      list.appendChild(li);
      return;
    }

    nodes.forEach((n, i) => {
      const li = doc.createElement("li");
      const btn = doc.createElement("button");
      btn.type = "button";
      btn.textContent = strings.mapMirrorNode(
        i + 1,
        nodes.length,
        strings.zoneName[n.zoneIndex] ?? "",
        n.type,
        n.grade,
      );
      btn.addEventListener("click", () => {
        onChoose(n.id);
      });
      li.appendChild(btn);
      list.appendChild(li);
    });
  }

  function clear(): void {
    if (renderedKey === "") return;
    renderedKey = "";
    heading.textContent = "";
    status.textContent = "";
    instructions.textContent = "";
    list.textContent = "";
    region.removeAttribute("aria-label");
  }

  function destroy(): void {
    region.remove();
  }

  return { update, clear, destroy };
}
