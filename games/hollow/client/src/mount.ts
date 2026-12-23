import hollowCss from "./style.css?inline";
import type { HollowSnapshot } from "@hollow/sim-core/sim-bootstrap";
import type { LineageEntry } from "@hollow/sim-core/lineage";
import type { PersonaSeed } from "@hollow/sim-core/persona";
import type { Intervention } from "@hollow/sim-core/protocols";
import type {
  WorkerInitMessage,
  WorkerInspectMessage,
  WorkerRequestLineageMessage,
  WorkerSetPausedMessage,
  WorkerSetSpeedMessage,
  WorkerStepMessage,
  WorkerShockMessage,
  WorkerRequestInterventionsMessage,
  WorkerOutbound,
} from "./worker/sim-worker";
import { startHollowApp } from "./render3d/app";
import { HOLLOW_BENCH_SEED, hollowBenchScene, runBench } from "./bench";
import { DebugOverlay, profileRequested, showUnsupportedNotice } from "@engine/core";
import { HOLLOW_PAL } from "./render/hollow-palette";
import {
  bakeOverlayIcons,
  createOverlayCanvas,
  resizeOverlayCanvas,
  drawAgentOverlay,
  type OverlayAgentInput,
} from "./render3d/overlay";
import { renderInspectPanel, type InspectPanelCallbacks } from "./inspect-panel";
import type { InspectDetail } from "./inspect-detail";
import { ingestEvents, ingestMetricsRow, resetResearchStore } from "./research-store";
import { createChroniclePanel } from "./chronicle-panel";
import { createDashboardPanel } from "./dashboard-panel";
import { createExportPanel } from "./export-panel";
import { renderPersonaSetupPanel } from "./persona-setup-panel";
import { DEFAULT_PERSONA_SEED_VALUE } from "./persona-form";
import { createTimeControlPanel } from "./time-control-panel";
import { createShockPanel } from "./shock-panel";
import { encodeRunDescriptor, decodeRunDescriptor, type RunDescriptor } from "./run-descriptor";

const TICKS_PER_DAY = 200;

export interface MountOptions {
  readonly pageHash: boolean;
  readonly card?: boolean;
  readonly bench?: boolean;
}

function perfHudWanted(bench: boolean): boolean {
  return import.meta.env.DEV || profileRequested() || bench;
}

function decodeHashDescriptor(): RunDescriptor | null {
  const raw = location.hash.startsWith("#") ? location.hash.slice(1) : location.hash;
  if (!raw) return null;
  try {
    return decodeRunDescriptor(raw);
  } catch {
    return null;
  }
}

export function mountHollow(container: HTMLElement, options: MountOptions): () => void {
  const appEl = document.createElement("div");
  appEl.className = "hollow-root";
  appEl.style.background = HOLLOW_PAL.black;
  appEl.style.color = HOLLOW_PAL.white;
  appEl.tabIndex = -1;

  const style = document.createElement("style");
  style.textContent = hollowCss;
  appEl.appendChild(style);

  const canvas = document.createElement("canvas");
  canvas.className = "hollow-scene";
  appEl.appendChild(canvas);
  container.appendChild(appEl);

  const focusRoot = (): void => appEl.focus({ preventScroll: true });
  appEl.addEventListener("pointerdown", focusRoot);

  resetResearchStore();

  const worker = new Worker(new URL("./worker/sim-worker", import.meta.url), { type: "module" });

  let stopRun: (() => void) | null = null;
  let unmounted = false;

  function startRun(input: { seed: number; persona?: PersonaSeed; replayLog?: Intervention[] }): void {
    const currentSeed = input.seed;
    const currentPersona: PersonaSeed = input.persona ?? {};

    const init: WorkerInitMessage = {
      type: "init",
      seed: input.seed,
      ticksPerDay: TICKS_PER_DAY,
      ...(input.persona ? { persona: input.persona } : {}),
      ...(input.replayLog ? { replayLog: input.replayLog } : {}),
    };
    worker.postMessage(init);

    let latestSnapshot: HollowSnapshot | null = null;
    let selectedAgentId: number | null = null;
    let followingAgentId: number | null = null;
    let currentDetail: InspectDetail | null = null;
    let panelEl: HTMLElement | null = null;
    let showTags = false;
    let showJobs = false;

    function removePanel(): void {
      if (panelEl) {
        panelEl.remove();
        panelEl = null;
      }
    }

    function showPanel(detail: InspectDetail): void {
      currentDetail = detail;
      removePanel();
      const callbacks: InspectPanelCallbacks = {
        onClose: closeSelection,
        onToggleFollow: toggleFollow,
        isFollowing: followingAgentId === detail.id,
      };
      panelEl = renderInspectPanel(detail, callbacks);
      appEl.appendChild(panelEl);
    }

    function closeSelection(): void {
      selectedAgentId = null;
      followingAgentId = null;
      currentDetail = null;
      app.setSelectedAgent(null);
      app.setFollow(null);
      removePanel();
    }

    function toggleFollow(): void {
      if (selectedAgentId === null) return;
      if (followingAgentId === selectedAgentId) {
        followingAgentId = null;
        app.setFollow(null);
      } else {
        followingAgentId = selectedAgentId;
        app.setFollow(selectedAgentId);
      }
      if (currentDetail) showPanel(currentDetail);
    }

    function handleChronicleClick(agentId: number): void {
      if (followingAgentId !== null) {
        followingAgentId = null;
        app.setFollow(null);
      }
      selectedAgentId = agentId;
      currentDetail = null;
      app.setSelectedAgent(agentId);
      const inspect: WorkerInspectMessage = { type: "inspect", agentId };
      worker.postMessage(inspect);

      const renderState = app.getAgentRenderState();
      if (renderState !== null && renderState.has(agentId)) {
        followingAgentId = agentId;
        app.setFollow(agentId);
      }
    }

    function handleAgentClicked(agentId: number | null): void {
      if (followingAgentId !== null) {
        followingAgentId = null;
        app.setFollow(null);
      }
      selectedAgentId = agentId;
      currentDetail = null;
      if (agentId === null) {
        removePanel();
        return;
      }
      const inspect: WorkerInspectMessage = { type: "inspect", agentId };
      worker.postMessage(inspect);
    }

    const app = startHollowApp(canvas, worker, {
      ticksPerDay: TICKS_PER_DAY,
      seed: currentSeed,
      onAgentClicked: handleAgentClicked,
      onFollowCancelled: () => {
        followingAgentId = null;
        if (currentDetail) showPanel(currentDetail);
      },
      onSceneReady: (camera, profile) => {
        if (options.bench === true) runBench(profile, hollowBenchScene(camera));
      },
      onRendererUnavailable: (message) =>
        showUnsupportedNotice(
          appEl,
          { text: HOLLOW_PAL.cream, background: HOLLOW_PAL.ink, border: HOLLOW_PAL.rust },
          message,
          "hollow-renderer-unavailable",
        ),
    });

    const pendingLineageResolvers: ((entries: LineageEntry[]) => void)[] = [];
    function requestLineage(): Promise<LineageEntry[]> {
      return new Promise((resolve) => {
        pendingLineageResolvers.push(resolve);
        const req: WorkerRequestLineageMessage = { type: "requestLineage" };
        worker.postMessage(req);
      });
    }

    const pendingInterventionResolvers: ((log: Intervention[]) => void)[] = [];
    function requestInterventions(): Promise<Intervention[]> {
      return new Promise((resolve) => {
        pendingInterventionResolvers.push(resolve);
        const req: WorkerRequestInterventionsMessage = { type: "requestInterventions" };
        worker.postMessage(req);
      });
    }

    worker.addEventListener("message", (event: MessageEvent<WorkerOutbound>) => {
      const msg = event.data;
      if (msg.type === "snapshot") {
        latestSnapshot = msg.snapshot;
      } else if (msg.type === "inspectResult") {
        if (msg.agentId !== selectedAgentId) return;
        if (msg.detail) showPanel(msg.detail);
        else removePanel();
      } else if (msg.type === "events") {
        ingestEvents(msg.events);
      } else if (msg.type === "metrics") {
        ingestMetricsRow(msg.row);
      } else if (msg.type === "lineage") {
        pendingLineageResolvers.shift()?.(msg.entries);
      } else if (msg.type === "interventions") {
        pendingInterventionResolvers.shift()?.(msg.log);
      }
    });

    const leftRail = document.createElement("div");
    leftRail.id = "hollow-left-rail";

    const chronicle = createChroniclePanel({ ticksPerDay: TICKS_PER_DAY, onSelectAgent: handleChronicleClick });
    const dashboard = createDashboardPanel();
    const exportPanel = createExportPanel({ requestLineage });

    leftRail.appendChild(chronicle.el);
    leftRail.appendChild(dashboard.el);
    leftRail.appendChild(exportPanel);
    appEl.appendChild(leftRail);

    const directorBar = document.createElement("div");
    directorBar.id = "hollow-director-bar";

    const timeControl = createTimeControlPanel({
      onSetPaused: (paused) => worker.postMessage({ type: "setPaused", paused } satisfies WorkerSetPausedMessage),
      onSetSpeed: (multiplier) => worker.postMessage({ type: "setSpeed", multiplier } satisfies WorkerSetSpeedMessage),
      onStep: () => worker.postMessage({ type: "step" } satisfies WorkerStepMessage),
    });

    const shareBtn = document.createElement("button");
    shareBtn.type = "button";
    shareBtn.className = "hollow-share-button";
    shareBtn.textContent = "Share";
    shareBtn.style.color = HOLLOW_PAL.ink;
    shareBtn.style.background = HOLLOW_PAL.cyan;
    shareBtn.addEventListener("click", () => {
      void (async () => {
        const log = await requestInterventions();
        const descriptor: RunDescriptor = { seed: currentSeed, persona: currentPersona, interventionLog: log };
        const encoded = encodeRunDescriptor(descriptor);
        location.hash = encoded;
        try {
          await navigator.clipboard.writeText(location.href);
        } catch {
          // Clipboard permission denied/unavailable — `location.hash` is
          // already set, so the address bar itself is shareable; nothing
          // further to do.
        }
      })();
    });

    const shockPanel = createShockPanel({
      onFireShock: (shock) => worker.postMessage({ type: "shock", shock } satisfies WorkerShockMessage),
    });

    const timeRow = document.createElement("div");
    timeRow.className = "hollow-director-bar-row";
    timeRow.appendChild(timeControl.el);
    if (options.pageHash) timeRow.appendChild(shareBtn);

    directorBar.appendChild(timeRow);
    directorBar.appendChild(shockPanel);
    appEl.appendChild(directorBar);

    const debugOverlay = new DebugOverlay(appEl, { corner: "bottom-right" });
    let showPerfHud = perfHudWanted(options.bench === true);
    debugOverlay.setVisible(showPerfHud);

    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "t" || e.key === "T") {
        showTags = !showTags;
      } else if (e.key === "j" || e.key === "J") {
        showJobs = !showJobs;
      } else if (e.key === "f" || e.key === "F") {
        toggleFollow();
      } else if (e.key === "`") {
        showPerfHud = !showPerfHud;
        debugOverlay.setVisible(showPerfHud);
      }
    };
    appEl.addEventListener("keydown", onKeyDown);
    focusRoot();

    const overlayCanvas = createOverlayCanvas(appEl);
    const overlayCtx = overlayCanvas.getContext("2d");
    if (!overlayCtx) {
      console.error("[hollow] 2D overlay canvas context unavailable — glyphs/tags will not render.");
    }
    const overlayIcons = overlayCtx ? bakeOverlayIcons(document.createElement("canvas")) : null;

    let overlayRaf = 0;
    function overlayFrame(): void {
      if (showPerfHud) {
        const frameReport = app.getRenderReport();
        if (frameReport) debugOverlay.setFrameReport(frameReport);
        debugOverlay.update({
          tick: latestSnapshot?.tick ?? 0,
          alpha: 0,
          entityCount: latestSnapshot?.agents.length ?? 0,
        });
      }

      if (overlayCtx) {
        const dpr = app.getDpr();
        const rect = canvas.getBoundingClientRect();
        resizeOverlayCanvas(overlayCanvas, rect.width, rect.height, dpr);
        overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const renderState = app.getAgentRenderState();
        const viewProj = app.getViewProj();
        if (renderState && viewProj && latestSnapshot) {
          const agents: OverlayAgentInput[] = [];
          for (const agent of latestSnapshot.agents) {
            const state = renderState.get(agent.id);
            if (!state) continue;
            agents.push({
              id: agent.id,
              headWorld: state.headWorld,
              action: agent.action,
              needs: agent.needs,
              starving: agent.starving,
              occupation: agent.occupation,
            });
          }
          drawAgentOverlay(overlayCtx, agents, {
            viewProj,
            width: rect.width,
            height: rect.height,
            showTags,
            showJobs,
            selectedAgentId,
            icons: overlayIcons,
          });
        } else {
          overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
        }
      }
      overlayRaf = requestAnimationFrame(overlayFrame);
    }
    overlayRaf = requestAnimationFrame(overlayFrame);

    stopRun = () => {
      cancelAnimationFrame(overlayRaf);
      appEl.removeEventListener("keydown", onKeyDown);
      app.dispose();
      chronicle.dispose();
      dashboard.dispose();
      debugOverlay.destroy();
      pendingLineageResolvers.length = 0;
      pendingInterventionResolvers.length = 0;
    };
  }

  const hashDescriptor = options.pageHash ? decodeHashDescriptor() : null;
  if (options.card === true) {
    startRun({ seed: 42 });
    worker.postMessage({ type: "setSpeed", multiplier: 8 } satisfies WorkerSetSpeedMessage);
    setTimeout(() => {
      for (const el of [...appEl.children]) {
        if (el !== canvas && el.tagName !== "STYLE") (el as HTMLElement).style.display = "none";
      }
      worker.postMessage({ type: "setPaused", paused: true });
      setTimeout(() => {
        (window as unknown as { __cardReady?: boolean }).__cardReady = true;
      }, 1500);
    }, 20000);
  } else if (options.bench === true) {
    startRun({ seed: HOLLOW_BENCH_SEED });
  } else if (hashDescriptor) {
    startRun({
      seed: hashDescriptor.seed,
      persona: hashDescriptor.persona,
      replayLog: [...hashDescriptor.interventionLog],
    });
  } else {
    const setupEl = renderPersonaSetupPanel({
      onStart: (seed) => {
        if (unmounted) return;
        setupEl.remove();
        startRun({ seed: seed.seed ?? DEFAULT_PERSONA_SEED_VALUE, persona: seed });
      },
    });
    appEl.appendChild(setupEl);
  }

  return () => {
    if (unmounted) return;
    unmounted = true;
    stopRun?.();
    stopRun = null;
    worker.terminate();
    appEl.removeEventListener("pointerdown", focusRoot);
    appEl.remove();
    resetResearchStore();
  };
}
