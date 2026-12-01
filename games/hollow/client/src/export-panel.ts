import { getEvents, getMetrics, getDroppedEventCount, onEvents } from "./research-store";
import { metricsCsv, eventsJsonl, lineageJson } from "@hollow/sim-core/observe";
import type { LineageEntry } from "@hollow/sim-core/lineage";
import { HOLLOW_PAL } from "./render/hollow-palette";

export interface ExportPanelOptions {
  requestLineage(): Promise<readonly LineageEntry[]>;
}

function el(tag: string, className: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

function exportButton(label: string, onClick: () => void): HTMLButtonElement {
  const btn = el("button", "hollow-export-button") as HTMLButtonElement;
  btn.type = "button";
  btn.textContent = label;
  btn.style.color = HOLLOW_PAL.cream;
  btn.style.background = HOLLOW_PAL.slate;
  btn.addEventListener("click", onClick);
  return btn;
}

export function triggerDownload(filename: string, content: string, mime: string, doc: Document = document): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = doc.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  doc.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function droppedEventsNoteText(droppedCount: number): string {
  if (droppedCount === 0) return "";
  return `events.jsonl is missing the oldest ${droppedCount} event${droppedCount === 1 ? "" : "s"} (chronicle buffer cap reached)`;
}

export function createExportPanel(opts: ExportPanelOptions): HTMLElement {
  const root = el("div", "hollow-export-panel");

  const metricsBtn = exportButton("Export metrics.csv", () => {
    triggerDownload("metrics.csv", metricsCsv(getMetrics()), "text/csv");
  });

  const eventsBtn = exportButton("Export events.jsonl", () => {
    triggerDownload("events.jsonl", eventsJsonl(getEvents()), "application/jsonl");
  });
  const droppedNote = el("div", "hollow-export-dropped-note");
  droppedNote.style.color = HOLLOW_PAL.rust;
  function refreshDroppedNote(): void {
    const text = droppedEventsNoteText(getDroppedEventCount());
    droppedNote.textContent = text;
    droppedNote.hidden = text === "";
  }
  refreshDroppedNote();
  onEvents(refreshDroppedNote);

  const lineageBtn = exportButton("Export lineage.json", () => {
    void opts.requestLineage().then((entries) => {
      triggerDownload("lineage.json", lineageJson(entries), "application/json");
    });
  });

  root.appendChild(metricsBtn);
  root.appendChild(eventsBtn);
  root.appendChild(droppedNote);
  root.appendChild(lineageBtn);
  return root;
}
