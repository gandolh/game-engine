import { FrameProfile, profileRequested, showUnsupportedNotice } from "@engine/core";
import { CITADEL_PAL as EDG } from "../render/citadel-palette";
import { findCoreBox, CORE_BOX_W, CORE_BOX_H } from "@citadel/sim-core";
import { MAX_ZOOM } from "@engine/core";
import { loadFontAtlas, loadIconAtlas } from "@engine/ui";
import { createCitadelRenderer, clampZoom } from "../render/citadel-renderer";
import type { GameMode } from "../ui/new-game-modal";
import { SEED, TICKS_PER_DAY } from "./constants";
import { canvas } from "./dom";
import { terrain } from "./terrain";
import { CitadelSimClient } from "../worker/sim-client";
import { setRendererState, camera, iso, renderer } from "./renderer-state";
import { initResourceHud, initSiegeHud } from "./hud-panels";
import { initInspectPanel } from "./inspect";
import { initBuildBar, updateModeLabel } from "./build-controls";
import { initVillagerPanel } from "./follow";
import { initSettingsDispatcher } from "./settings";
import { initMinimap } from "./minimap-wiring";
import { debugOverlay, initDebugOverlay } from "./debug-overlay-wiring";
import { initNewGameModal, newGameMirror } from "./new-game";
import {
  useServer,
  client,
  markOpeningFramed,
  openingFramed,
  currentBuildings,
  currentVillagers,
  latestSnapshot,
} from "./sim-client";
import { benchRequested, startCitadelBench } from "./bench";
import { loop, setFrameProfile } from "./render-loop";
import { tileToScreenCss } from "./screen-mapping";

if (import.meta.env.DEV) {
  (window as unknown as { __citadel?: unknown }).__citadel = {
    send: (cmd: unknown) => client.sendCommand(cmd as never),
    terrain: () => terrain,
    buildings: () => currentBuildings,
    villagers: () => currentVillagers,
    snapshot: () => latestSnapshot,
    tileToScreenCss: (tx: number, ty: number) => tileToScreenCss(tx + 0.5, ty + 0.5),
    windowState: () => renderer.staticLayerInfo(),
    camera: () => ({ centerX: camera.centerX, centerY: camera.centerY, zoom: camera.zoom }),
    panTo: (tx: number, ty: number) => {
      const c = iso.tileCenterToIso(tx, ty);
      camera.setCenter(c.x, c.y);
    },
  };
}

function startGame(mode: GameMode): void {
  newGameMirror?.update(null);

  if (!useServer && mode === "challenge") {
    const core = findCoreBox(terrain.cells, terrain.width, terrain.height);
    const cx = (core?.x ?? Math.floor(terrain.width / 2)) + CORE_BOX_W / 2;
    const cy = (core?.y ?? Math.floor(terrain.height / 2)) + CORE_BOX_H / 2;
    const c = iso.tileToIso(cx, cy);
    camera.setCenter(c.x, c.y);
    camera.setZoom(clampZoom(MAX_ZOOM));
    markOpeningFramed();
  }

  client.init(SEED, TICKS_PER_DAY, terrain.width, terrain.height, mode);
  updateModeLabel();
}

async function boot(): Promise<void> {
  let created: Awaited<ReturnType<typeof createCitadelRenderer>>;
  try {
    const textureLimit = import.meta.env.DEV
      ? Number(new URLSearchParams(location.search).get("textureLimit") ?? 0)
      : 0;
    created = await createCitadelRenderer(canvas, terrain, textureLimit > 0 ? { textureLimit } : {});
  } catch (err) {
    console.error("[citadel render] WebGL2 unavailable:", err);
    showUnsupportedNotice(document.body, {
      text: EDG.cream,
      background: EDG.ink,
      border: EDG.rust,
    });
    throw err;
  }
  setRendererState(created);

  const bench = benchRequested();
  const profile = new FrameProfile({
    game: "citadel",
    enabled: profileRequested() || bench,
    canvas,
    build: import.meta.env.MODE,
    seed: SEED,
  });
  if (profile.enabled) renderer.profileUi = true;
  setFrameProfile(profile);
  if (client instanceof CitadelSimClient) client.setTimers(profile.timers);

  renderer.addAtlas(await loadFontAtlas());
  renderer.addAtlas(await loadIconAtlas());
  initResourceHud();

  initSiegeHud();

  initInspectPanel();

  initVillagerPanel();

  initBuildBar();

  initSettingsDispatcher();

  initMinimap();

  initDebugOverlay(document.body);
  if (debugOverlay !== undefined) profile.attachOverlay(debugOverlay);

  const params = typeof location !== "undefined" ? new URLSearchParams(location.search) : new URLSearchParams();
  const urlMode: GameMode | null = params.has("challenge") ? "challenge" : params.has("cozy") || bench ? "cozy" : null;
  const preChosen: GameMode | null = useServer ? "cozy" : urlMode;
  initNewGameModal(preChosen, startGame);

  if (preChosen !== null) startGame(preChosen);
  requestAnimationFrame(loop);
  profile.start();
  if (bench)
    startCitadelBench(
      profile,
      () => camera,
      iso.worldPxW,
      () => openingFramed,
    );
}

const SHOWCASE_MODE = import.meta.env.DEV && new URLSearchParams(location.search).has("showcase");

const CARD_MODE = import.meta.env.DEV && new URLSearchParams(location.search).has("card");

if (CARD_MODE) {
  void import("../render/card")
    .then((m) => m.runCard(canvas, terrain))
    .catch((err) => console.error("[citadel] card boot failed", err));
} else if (SHOWCASE_MODE) {
  void (async () => {
    const { runShowcase } = await import("../render/showcase");
    const handle = await runShowcase(canvas, terrain);
    (window as unknown as { __citadelShowcase?: unknown }).__citadelShowcase = handle;
    // eslint-disable-next-line no-console -- the showcase announces itself in the dev console
    console.info("[citadel] showcase mode — toggles on window.__citadelShowcase.toggles");
  })().catch((err) => console.error("[citadel] showcase boot failed", err));
} else {
  void boot().catch((err) => {
    console.error("[citadel] boot failed", err);
  });
}
