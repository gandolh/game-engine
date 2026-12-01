import { CHRONICLE_CAP, type ChronicleEvent, type MetricsRow } from "@hollow/sim-core/observe";

type EventsListener = (delta: readonly ChronicleEvent[]) => void;
type MetricsListener = (row: MetricsRow) => void;

let ring: (ChronicleEvent | undefined)[] = new Array(CHRONICLE_CAP);
let head = 0;
let size = 0;
let droppedEventCount = 0;
let materialized: readonly ChronicleEvent[] | null = null;

const metricsRows: MetricsRow[] = [];
const eventsListeners = new Set<EventsListener>();
const metricsListeners = new Set<MetricsListener>();

function pushEvent(ev: ChronicleEvent): void {
  if (size < CHRONICLE_CAP) {
    ring[size] = ev;
    size++;
  } else {
    ring[head] = ev;
    head = (head + 1) % CHRONICLE_CAP;
    droppedEventCount++;
  }
  materialized = null;
}

function materializeEvents(): readonly ChronicleEvent[] {
  if (materialized) return materialized;
  const out: ChronicleEvent[] = new Array(size);
  for (let i = 0; i < size; i++) {
    out[i] = ring[(head + i) % CHRONICLE_CAP] as ChronicleEvent;
  }
  materialized = out;
  return out;
}

export function ingestEvents(delta: readonly ChronicleEvent[]): void {
  if (delta.length === 0) return;
  for (const ev of delta) pushEvent(ev);
  for (const listener of eventsListeners) listener(delta);
}

export function ingestMetricsRow(row: MetricsRow): void {
  metricsRows.push(row);
  for (const listener of metricsListeners) listener(row);
}

export function getEvents(): readonly ChronicleEvent[] {
  return materializeEvents();
}

export function getDroppedEventCount(): number {
  return droppedEventCount;
}

export function getMetrics(): readonly MetricsRow[] {
  return metricsRows;
}

export function onEvents(listener: EventsListener): () => void {
  eventsListeners.add(listener);
  return () => eventsListeners.delete(listener);
}

export function onMetricsRow(listener: MetricsListener): () => void {
  metricsListeners.add(listener);
  return () => metricsListeners.delete(listener);
}

export function resetResearchStore(): void {
  ring = new Array(CHRONICLE_CAP);
  head = 0;
  size = 0;
  droppedEventCount = 0;
  materialized = null;
  metricsRows.length = 0;
  eventsListeners.clear();
  metricsListeners.clear();
}
