import {
  loadAllAtlasSheets,
  Camera2D,
  createRenderer,
  EDG,
  Keyboard,
  ParticleSystem,
  RainField,
  createNoiseGeneratorFromUrl,
  showUnsupportedNotice,
  FrameProfile,
} from "@engine/core";
import type { NoiseGenerator, RendererLike } from "@engine/core";
import { loadFontAtlas, computeLayout, renderTree, panelStart } from "@engine/ui";
import { createUIHost } from "./ui/canvas/ui-host";
import type { UIHost } from "./ui/canvas/ui-host";
import { createHomeScreen } from "./ui/canvas/home-screen";
import { createLoadingScreen } from "./ui/canvas/loading-screen";
import { SimClient } from "./net/sim-client";
import { parseRun, serializeRun } from "@farm/sim-core/run-descriptor";

import { CONFIG, CAMERA_CONFIG, PROFILE_ENABLED } from "./main/config";
import { benchRequested, farmBenchScene, runBench } from "./main/bench";
import {
  setupCameraListeners,
  setSimClient,
  setCamera,
  setFocusedFarmerId,
  setPanOffset,
  applyFocusAndPan,
  _camera,
} from "./main/camera";
import { buildPanels } from "./main/panels";
import { wirePlayback, registerHotkeys } from "./main/playback";
import { bakeStaticLayer } from "./main/static-layer";
import { createLoadingHandover } from "./main/loading-handover";
import { AmbientLayer } from "./main/ambient";
import { ParticleDirector } from "./main/particles";
import { createRenderLoop } from "./main/render-loop";
import { readFrameView, type FrameView } from "./main/frame-view";
import { JuiceLayer } from "./main/juice";
import { FarmAudio } from "./main/audio";
import { showFatal } from "./main/fatal";
import { hostClientId } from "./main/host-client-id";
import { createConnectionBanner } from "./main/connection-banner";
import { leaveForNewRun, leaveRunForReload, takeRunFromReload } from "./main/restart";

interface Runtime {
  renderer: RendererLike;
  profile: FrameProfile;
  noiseGen: NoiseGenerator | null;
  keyboard: Keyboard;
  uiHost: UIHost;
  camera: Camera2D;
  audio: FarmAudio;
}

async function loadNoiseGenerator(): Promise<NoiseGenerator | null> {
  try {
    const gen = await createNoiseGeneratorFromUrl(`${import.meta.env.BASE_URL}wasm/noise.wasm`);
    // eslint-disable-next-line no-console -- one startup line, as the other loaders print
    console.info("[wasm] noise module loaded");
    return gen;
  } catch (err) {
    console.warn("[wasm] noise module unavailable:", err);
    return null;
  }
}

async function setupRuntime(canvas: HTMLCanvasElement): Promise<Runtime> {
  const atlasMap = await loadAllAtlasSheets("/atlas/index.json", import.meta.env.BASE_URL);
  const camera = new Camera2D(CAMERA_CONFIG);
  setCamera(camera);

  let renderer: RendererLike;
  try {
    const textureLimit = import.meta.env.DEV
      ? Number(new URLSearchParams(location.search).get("textureLimit") ?? 0)
      : 0;
    renderer = await createRenderer(canvas, camera, {
      // eslint-disable-next-line no-console -- one startup line naming the render backend
      onBackend: (b) => console.info("[render] backend:", b),
      ...(textureLimit > 0 ? { textureLimit } : {}),
    });
  } catch (err) {
    console.error("[render] WebGL2 unavailable:", err);
    showUnsupportedNotice(document.body, {
      text: EDG.cream,
      background: EDG.ink,
      border: EDG.rust,
    });
    throw err;
  }
  const profile = new FrameProfile({
    game: "farm",
    enabled: PROFILE_ENABLED,
    canvas,
    build: import.meta.env.MODE,
  });
  for (const atlas of atlasMap.values()) {
    renderer.addAtlas(atlas);
  }
  renderer.addAtlas(await loadFontAtlas());

  renderer.clearColor = EDG.blue;
  setupCameraListeners(canvas, camera);
  const keyboard = new Keyboard();
  keyboard.attach(window);

  const SCROLL_KEYS = new Set(["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"]);
  window.addEventListener("keydown", (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    const tag = target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable) return;
    if (SCROLL_KEYS.has(e.code)) e.preventDefault();
  });
  const noiseGen = await loadNoiseGenerator();

  const uiHost = createUIHost(renderer, canvas);

  // global input wiring above.
  const audio = new FarmAudio();
  const unlockAudio = (): void => {
    window.removeEventListener("pointerdown", unlockAudio);
    window.removeEventListener("keydown", unlockAudio);
    void audio.unlock();
  };
  window.addEventListener("pointerdown", unlockAudio, { once: true });
  window.addEventListener("keydown", unlockAudio, { once: true });

  return { renderer, profile, noiseGen, keyboard, uiHost, camera, audio };
}

function positionSeedInput(
  view: FrameView,
  input: HTMLInputElement,
  slot: { rect: { x: number; y: number; width: number; height: number } },
): void {
  const left = `${view.left + slot.rect.x}px`;
  const top = `${view.top + slot.rect.y}px`;
  if (input.style.left !== left) input.style.left = left;
  if (input.style.top !== top) input.style.top = top;
}

async function boot(): Promise<void> {
  const canvasEl = document.getElementById("canvas") as HTMLCanvasElement | null;
  const fatalEl = document.getElementById("fatal");
  if (!canvasEl || !fatalEl) throw new Error("Missing #canvas/#fatal");
  const canvas: HTMLCanvasElement = canvasEl;
  const fatal: HTMLElement = fatalEl;

  const shared = parseRun(location.hash);
  const defaultSeed = shared?.seed ?? CONFIG.seed;
  const maxDays = shared?.maxDays ?? CONFIG.maxDays;
  const ticksPerDay = shared?.ticksPerDay ?? CONFIG.ticksPerDay;

  let runtime: Runtime;
  try {
    runtime = await setupRuntime(canvas);
  } catch (err) {
    showFatal(fatal, err);
    throw err;
  }
  const { renderer, uiHost } = runtime;

  if (benchRequested()) {
    void startGame(canvas, fatal, runtime, {
      seed: CONFIG.seed,
      maxDays: CONFIG.maxDays,
      ticksPerDay: CONFIG.ticksPerDay,
    });
    return;
  }

  const again = takeRunFromReload();
  if (again !== null) {
    void startGame(canvas, fatal, runtime, again);
    return;
  }

  let screenRafId = 0;
  let homeDismissed = false;
  const home = createHomeScreen(
    {
      onStart: (seed) => {
        if (homeDismissed) return;
        homeDismissed = true;
        cancelAnimationFrame(screenRafId);
        home.destroy();
        homeRoot.mirror?.update(home.root);
        void startGame(canvas, fatal, runtime, { seed, maxDays, ticksPerDay });
      },
    },
    { defaultSeed },
  );
  const homeRoot = uiHost.registerRoot({
    getRoot: () => (homeDismissed ? null : home.root),
    a11yMount: document.getElementById("ui-a11y-home"),
    a11yLabel: "Start a Farm Valley run",
  });

  function renderHome(): void {
    const view = readFrameView(canvas);
    renderer.beginFrame();
    home.refresh();
    computeLayout(home.root, 0, 0);
    const hx = panelStart((view.clientWidth - home.root.rect.width) / 2, 0);
    const hy = panelStart((view.clientHeight - home.root.rect.height) / 2, 0);
    computeLayout(home.root, hx, hy);
    homeRoot.mirror?.update(home.root);
    positionSeedInput(view, home.seedInputEl, home.seedSlot);
    uiHost.surface.begin();
    renderTree(uiHost.surface, home.root);
    uiHost.surface.end();
    renderer.endFrame();
    screenRafId = requestAnimationFrame(renderHome);
  }
  screenRafId = requestAnimationFrame(renderHome);
}

async function startGame(
  canvas: HTMLCanvasElement,
  fatal: HTMLElement,
  runtime: Runtime,
  run: { seed: number; maxDays: number; ticksPerDay: number },
): Promise<void> {
  const { renderer, noiseGen, keyboard, uiHost, audio } = runtime;
  const { seed, maxDays, ticksPerDay } = run;

  const loading = createLoadingScreen();
  const loadingRoot = uiHost.registerRoot({
    getRoot: () => (loadingActive ? loading.root : null),
    a11yMount: document.getElementById("ui-a11y-loading"),
    a11yLabel: "Loading",
  });
  let loadingActive = true;
  let loadingProgress = "Loading assets…";
  let runEnded = false;
  let loadingRafId = 0;
  let loadingPlacedFor = "";
  function renderLoading(): void {
    if (!loadingActive) return;
    const view = readFrameView(canvas);
    renderer.beginFrame();
    const size = `${view.clientWidth}x${view.clientHeight}`;
    if (loading.refresh({ seed, progress: loadingProgress, ended: runEnded }) || size !== loadingPlacedFor) {
      loadingPlacedFor = size;
      computeLayout(loading.root, 0, 0);
      const lx = panelStart((view.clientWidth - loading.root.rect.width) / 2, 0);
      const ly = panelStart((view.clientHeight - loading.root.rect.height) / 2, 0);
      computeLayout(loading.root, lx, ly);
      loadingRoot.mirror?.update(loading.root);
    }
    uiHost.surface.begin();
    renderTree(uiHost.surface, loading.root);
    uiHost.surface.end();
    renderer.endFrame();
    loadingRafId = requestAnimationFrame(renderLoading);
  }
  loadingRafId = requestAnimationFrame(renderLoading);

  const handover = createLoadingHandover(() => {
    loadingActive = false;
    cancelAnimationFrame(loadingRafId);
    loadingRoot.mirror?.update(loading.root);
  });
  let startBench: (() => void) | null = null;

  try {
    loadingProgress = "Building world…";

    const client = new SimClient();
    setSimClient(client);

    const juice = new JuiceLayer(document.body, audio);

    const banner = createConnectionBanner(document.body, {
      startAgain: () => {
        leaveRunForReload(run);
        location.reload();
      },
      goHome: () => location.reload(),
    });
    client.onConnection((state) => {
      runEnded = state.kind === "gone" || state.kind === "refused";
      banner.show(state);
    });
    client.onRejoin(() => juice.signalResync());

    window.addEventListener("keydown", (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable) return;
      if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        audio.muted = !audio.muted;
      }
    });

    const { actions: playbackActions, handlers: playbackHandlers } = wirePlayback(client);

    const origSkip = playbackHandlers.doSkipToHighlight;
    playbackHandlers.doSkipToHighlight = (): void => {
      juice.signalResync();
      origSkip();
    };
    playbackActions.skipToHighlight = playbackHandlers.doSkipToHighlight;

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) juice.signalResync();
    });

    registerHotkeys(playbackHandlers);

    let shareStatus = "";
    const onShare = (): void => {
      const serialized = serializeRun({ seed, maxDays, ticksPerDay });
      location.hash = "run=" + serialized;
      const url = location.href;
      const clip = navigator.clipboard;
      if (clip && typeof clip.writeText === "function") {
        clip.writeText(url).then(
          () => {
            shareStatus = "copied URL to clipboard";
          },
          () => {
            shareStatus = "URL in address bar (copy failed)";
          },
        );
      } else {
        shareStatus = "URL in address bar";
      }
    };

    const focusFarmer = (id: number | null): void => {
      setFocusedFarmerId(id);
      setPanOffset({ x: 0, y: 0 });
      if (_camera !== null) applyFocusAndPan(_camera);
    };

    const panels = buildPanels(
      document.body,
      uiHost,
      canvas,
      {
        onSelectFarmer: focusFarmer,
        playback: playbackActions,
        onShare,
        onNewRun: () => {
          leaveForNewRun();
          location.reload();
        },
        swapSlots: (from, to) => {
          if (client.owner) client.swapSlots(from, to);
        },
        isOwner: () => client.owner,
      },
      benchRequested(),
    );

    if (benchRequested()) startBench = () => runBench(runtime.profile, farmBenchScene());

    const ambient = new AmbientLayer();
    bakeStaticLayer(client, renderer, noiseGen, seed, ambient, () => handover.baked());

    const particles = new ParticleSystem();
    const particleDirector = new ParticleDirector(particles, client);
    const rain = new RainField();

    loadingProgress = "Starting sim…";
    client.init({
      seed,
      tickRateHz: CONFIG.tickRateHz,
      ticksPerDay,
      maxDays,
      clientId: hostClientId(),
    });

    const renderLoop = createRenderLoop({
      client,
      renderer,
      profile: runtime.profile,
      keyboard,
      particles,
      particleDirector,
      rain,
      canvas,
      panels,
      seed,
      maxDays,
      ticksPerDay,
      ambient,
      juice,
      uiHost,
      getShareStatus: () => shareStatus,
      onFirstFrame: () => startBench?.(),
    });

    handover.loopReady(() => renderLoop.start());
  } catch (err) {
    loadingActive = false;
    cancelAnimationFrame(loadingRafId);
    showFatal(fatal, err);
    throw err;
  }
}

if (import.meta.env.DEV && new URLSearchParams(location.search).has("card")) {
  const canvasEl = document.getElementById("canvas") as HTMLCanvasElement | null;
  if (canvasEl) void import("./card").then((m) => m.runCard(canvasEl));
} else {
  void boot();
}
