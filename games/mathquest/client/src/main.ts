import "./style.css";
import {
  Camera2D,
  FrameProfile,
  createRenderer,
  loadAllAtlasSheets,
  showUnsupportedNotice,
  type RendererLike,
} from "@engine/core";
import {
  UISurface,
  loadFontAtlas,
  computeLayout,
  renderTree,
  createInputDispatcher,
  createA11yMirror,
  type ContainerNode,
  type InputDispatcher,
  type A11yMirror,
} from "@engine/ui";
import {
  CLASS_RECORD_STORAGE_KEY,
  DEFAULT_LOCALE,
  EMPTY_MASTERY_STORE,
  FRESH_CLASS_RECORD,
  LIFELINE_KINDS,
  LOCALE_STORAGE_KEY,
  MASTERY_STORAGE_KEY,
  mergeClassRecords,
  mergeMastery,
  parseClassRecord,
  parseLocale,
  parseMasteryStore,
} from "@mathquest/sim-core";
import type {
  AnswerResponse,
  ClassRecord,
  CombatSnapshot,
  GameSnapshot,
  Locale,
  MasteryStore,
} from "@mathquest/sim-core";
import { isGameKey, isLanguageKey } from "./game-key";
import { MATE_PAL } from "./render/mate-palette";
import { benchRequested, mateBenchScene, runBench } from "./bench";
import { MATE_THEME } from "./render/mate-theme";
import { pickSeed } from "./seed";
import { getStrings, type Strings } from "./strings";
import { FINAL_HOLD_MS, finalCombatView } from "./ui/combat-fx";
import { createCombatScreen, type CombatScreen, type CombatScreenActions } from "./ui/combat-screen";
import { createRestScreen, type RestScreen, type RestScreenActions } from "./ui/rest-screen";
import { createLevelUpScreen, type LevelUpScreen, type LevelUpScreenActions } from "./ui/levelup-screen";
import { createLootScreen, type LootScreen, type LootScreenActions } from "./ui/loot-screen";
import { attachCanvasInput } from "./ui/canvas-input";
import { createClassScreen, type ClassScreen, type ClassScreenActions } from "./ui/class-screen";
import { createMapScreen } from "./ui/map-screen";
import { createMapMirror, type MapMirror } from "./ui/map-mirror";
import { createRunOverScreen, type RunOverScreen, type RunOverScreenActions } from "./ui/run-over-screen";
import type { WorkerInbound, WorkerOutbound } from "./worker/sim-worker";

const SEED = pickSeed(location.search, () => crypto.getRandomValues(new Uint32Array(1))[0] ?? 1);
const MAX_ANSWER_DIGITS = 5;

const BENCH = benchRequested();
const PROFILE = new URLSearchParams(location.search).has("profile") || BENCH;
const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)");

const canvasRaw = document.getElementById("scene");
if (!(canvasRaw instanceof HTMLCanvasElement)) {
  throw new Error("mathquest: #scene canvas missing from index.html");
}
const canvas: HTMLCanvasElement = canvasRaw;
const a11yMount = document.getElementById("ui-a11y-mirror");
const mapA11yMount = document.getElementById("ui-a11y-map");

function loadMastery(): MasteryStore {
  try {
    return parseMasteryStore(localStorage.getItem(MASTERY_STORAGE_KEY));
  } catch {
    return EMPTY_MASTERY_STORE;
  }
}

// A save reads, joins and writes without a pause in between, so two tabs can't come between each other's steps.
function saveMastery(own: MasteryStore): void {
  try {
    const stored = parseMasteryStore(localStorage.getItem(MASTERY_STORAGE_KEY));
    localStorage.setItem(MASTERY_STORAGE_KEY, JSON.stringify(mergeMastery(stored, own)));
  } catch {
    // Storage unavailable/full — degrade silently, same as `loadMastery`.
  }
}

function loadClasses(): ClassRecord {
  try {
    return parseClassRecord(localStorage.getItem(CLASS_RECORD_STORAGE_KEY));
  } catch {
    return FRESH_CLASS_RECORD;
  }
}

function saveClasses(own: ClassRecord): void {
  try {
    const stored = parseClassRecord(localStorage.getItem(CLASS_RECORD_STORAGE_KEY));
    localStorage.setItem(CLASS_RECORD_STORAGE_KEY, JSON.stringify(mergeClassRecords(stored, own)));
  } catch {
    // Storage unavailable/full — degrade silently, same as `saveMastery`.
  }
}

function loadLocale(): Locale {
  try {
    return parseLocale(localStorage.getItem(LOCALE_STORAGE_KEY));
  } catch {
    return "ro";
  }
}

function saveLocale(locale: Locale): void {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Storage unavailable/full — degrade silently, same as `saveMastery`.
  }
}

document.body.style.background = MATE_PAL.black;
document.body.style.color = MATE_PAL.cream;

async function main(): Promise<void> {
  const camera = new Camera2D({ worldUnitsX: 960, worldUnitsY: 540, centerX: 480, centerY: 270 });
  let renderer: RendererLike;
  try {
    renderer = await createRenderer(canvas, camera);
  } catch (err) {
    console.error("[mathquest] WebGL2 unavailable:", err);
    showUnsupportedNotice(document.body, {
      text: MATE_PAL.cream,
      background: MATE_PAL.black,
      border: MATE_PAL.gold,
    });
    throw err;
  }
  renderer.clearColor = MATE_PAL.black;
  const profile = new FrameProfile({
    game: "mathquest",
    enabled: PROFILE,
    canvas,
    build: import.meta.env.MODE,
    seed: SEED,
    overlayParent: document.body,
    overlayCorner: "bottom-right",
  });
  if (profile.enabled) renderer.profileUi = true;
  renderer.addAtlas(await loadFontAtlas());
  for (const atlas of (await loadAllAtlasSheets("/atlas/index.json", import.meta.env.BASE_URL)).values()) {
    renderer.addAtlas(atlas);
  }
  const surface = new UISurface(renderer);

  let locale: Locale = BENCH ? DEFAULT_LOCALE : loadLocale();
  let strings: Strings = getStrings(locale);

  const worker = new Worker(new URL("./worker/sim-worker", import.meta.url), { type: "module" });
  const post = (msg: WorkerInbound): void => worker.postMessage(msg);

  let latest: GameSnapshot | null = null;
  let held: { readonly view: CombatSnapshot; readonly until: number } | null = null;
  let lastPersistedMastery = JSON.stringify(EMPTY_MASTERY_STORE);
  let currentMastery: MasteryStore = BENCH ? EMPTY_MASTERY_STORE : loadMastery();
  // The bench boots without a class record, so it plays the fixed ladder and its numbers stay comparable.
  let currentClasses: ClassRecord = BENCH ? FRESH_CLASS_RECORD : loadClasses();
  let lastPersistedClasses = JSON.stringify(currentClasses);
  const initMessage = (): WorkerInbound => ({
    type: "init",
    seed: SEED,
    mastery: currentMastery,
    locale,
    ...(BENCH ? {} : { classes: currentClasses }),
  });
  worker.addEventListener("message", (event: MessageEvent<WorkerOutbound>) => {
    const readStart = performance.now();
    const msg = event.data;
    const readEnd = performance.now();
    if (msg.type === "snapshot") {
      const prev = latest;
      const now = performance.now();
      latest = msg.snapshot;
      combatScreen.observe(msg.snapshot, now);
      if (prev?.mode === "combat" && msg.snapshot.mode !== "combat" && msg.snapshot.run.lastFight !== null) {
        held = { view: finalCombatView(prev.combat, msg.snapshot), until: now + FINAL_HOLD_MS };
      }
      if (msg.snapshot.mode === "choose_class" && prev?.mode !== "choose_class") {
        dispatcher.focus(classScreen.focusTarget(msg.snapshot.run.classes ?? FRESH_CLASS_RECORD));
        syncFocus();
      }
      const classes = msg.snapshot.run.classes;
      if (!BENCH && classes !== null) {
        currentClasses = classes;
        const serializedClasses = JSON.stringify(classes);
        if (serializedClasses !== lastPersistedClasses) {
          lastPersistedClasses = serializedClasses;
          saveClasses(classes);
        }
      }
      currentMastery = msg.snapshot.run.mastery;
      const serialized = JSON.stringify(msg.snapshot.run.mastery);
      if (!BENCH && serialized !== lastPersistedMastery) {
        lastPersistedMastery = serialized;
        saveMastery(msg.snapshot.run.mastery);
      }
      if (profile.enabled) {
        profile.timers.add("snapshot.read", readEnd - readStart);
        profile.timers.add("snapshot.apply", performance.now() - readEnd);
        if (msg.postMs !== undefined) profile.timers.add("snapshot.post", msg.postMs);
      }
    }
  });

  let typedValue = "";

  const combatActions: CombatScreenActions = {
    chooseAction(action) {
      typedValue = "";
      post({ type: "choose-action", action });
    },
    appendDigit(digit) {
      if (typedValue.length >= MAX_ANSWER_DIGITS) return;
      if (typedValue === "0") typedValue = String(digit);
      else typedValue += String(digit);
    },
    backspace() {
      typedValue = typedValue.slice(0, -1);
    },
    submit() {
      if (typedValue.length === 0) return;
      const response: AnswerResponse = { kind: "typed", value: Number(typedValue) };
      post({ type: "submit-answer", response });
      typedValue = "";
    },
    submitChoice(index) {
      const problem = latest !== null && latest.mode === "combat" ? latest.combat.problem : null;
      if (problem !== null && problem.kind === "choice" && problem.disabledChoices.includes(index)) return;
      const response: AnswerResponse = { kind: "choice", index };
      post({ type: "submit-answer", response });
    },
    acknowledgeTeach() {
      post({ type: "acknowledge-teach" });
    },
    useLifeline(kind) {
      post({ type: "use-lifeline", kind });
    },
    restart() {
      typedValue = "";
      post({ type: "new-run" });
    },
  };
  const mapScreen = createMapScreen();
  let hoverId: number | null = null;
  const KEY_PAN_STEP = 90;

  const runOverActions: RunOverScreenActions = {
    newRun() {
      post({ type: "new-run" });
    },
  };

  const levelUpActions: LevelUpScreenActions = {
    chooseUpgrade(index) {
      post({ type: "choose-level-up", index });
    },
  };

  const restActions: RestScreenActions = {
    chooseRest(option) {
      post({ type: "choose-rest", option });
    },
  };

  const classActions: ClassScreenActions = {
    chooseClass(cls) {
      post({ type: "choose-class", cls });
    },
  };

  const lootActions: LootScreenActions = {
    chooseLoot(index) {
      post({ type: "choose-loot", index });
    },
    skipLoot() {
      post({ type: "choose-loot", index: -1 });
    },
  };

  let combatScreen: CombatScreen;
  let runOverScreen: RunOverScreen;
  let levelUpScreen: LevelUpScreen;
  let restScreen: RestScreen;
  let lootScreen: LootScreen;
  let classScreen: ClassScreen;

  function buildScreens(): void {
    combatScreen = createCombatScreen(combatActions, strings);
    runOverScreen = createRunOverScreen(runOverActions, strings);
    levelUpScreen = createLevelUpScreen(levelUpActions, strings);
    restScreen = createRestScreen(restActions, strings);
    lootScreen = createLootScreen(lootActions, strings);
    classScreen = createClassScreen(classActions, strings);
  }
  buildScreens();

  function currentWidgetRoot(): ContainerNode | null {
    if (latest === null || held !== null) return null;
    switch (latest.mode) {
      case "choose_class":
        return classScreen.root;
      case "map":
        return null;
      case "combat":
        return combatScreen.root;
      case "level_up":
        return levelUpScreen.root;
      case "rest":
        return restScreen.root;
      case "loot":
        return lootScreen.root;
      case "run_won":
      case "run_lost":
        return runOverScreen.root;
    }
  }

  const dispatcher: InputDispatcher = createInputDispatcher(currentWidgetRoot);
  let mirror: A11yMirror | undefined;
  if (a11yMount !== null) {
    mirror = createA11yMirror(a11yMount, {
      rootLabel: "MateQuest",
      onFocusNode: (id) => (id === null ? dispatcher.blur() : dispatcher.focus(id)),
    });
  }
  const syncFocus = (): void => mirror?.setFocus(dispatcher.focused()?.id ?? null);

  const mapMirror: MapMirror | undefined =
    mapA11yMount === null
      ? undefined
      : createMapMirror(mapA11yMount, (id) => {
          if (latest !== null && latest.mode === "map" && latest.run.reachableIds.includes(id)) {
            post({ type: "choose-node", id });
          }
        });

  function toggleLocale(): void {
    locale = locale === "ro" ? "en" : "ro";
    saveLocale(locale);
    strings = getStrings(locale);
    buildScreens();

    typedValue = "";
    canvasInput.reset();
    dispatcher.blur();
    mirror?.update(null);
    latest = null;
    held = null;

    post(initMessage());
  }

  function inLocaleToggle(x: number, y: number): boolean {
    const r = mapScreen.localeToggleRect(canvas.clientWidth, canvas.clientHeight);
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }
  const canvasInput = attachCanvasInput(canvas, {
    inMap: () => held === null && latest !== null && latest.mode === "map",
    dispatcher,
    syncFocus,
    mapClick(x, y) {
      if (inLocaleToggle(x, y)) {
        toggleLocale();
        return;
      }
      const id = mapScreen.nodeAtScreen(x, y);
      if (id !== null && latest !== null && latest.mode === "map" && latest.run.reachableIds.includes(id)) {
        post({ type: "choose-node", id });
      }
    },
    mapPan(dx, dy) {
      mapScreen.panBy(dx, dy);
      hoverId = null;
    },
    mapHover(x, y) {
      hoverId = mapScreen.nodeAtScreen(x, y);
    },
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (latest === null || latest.mode !== "map") return;
      mapScreen.panBy(Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY, 0);
      e.preventDefault();
    },
    { passive: false },
  );

  window.addEventListener("pointerdown", () => {
    held = null;
  });

  window.addEventListener("keydown", (e) => {
    if (!isGameKey(e)) return;
    if (held !== null) {
      held = null;
      e.preventDefault();
      return;
    }
    const active = document.activeElement;
    if (active !== null && a11yMount !== null && a11yMount.contains(active)) return;

    if (isLanguageKey(e.key, latest?.mode)) {
      toggleLocale();
      e.preventDefault();
      return;
    }

    if (latest !== null && latest.mode === "map") {
      if (e.key === "ArrowLeft") {
        mapScreen.panBy(-KEY_PAN_STEP, 0);
        e.preventDefault();
        return;
      }
      if (e.key === "ArrowRight") {
        mapScreen.panBy(KEY_PAN_STEP, 0);
        e.preventDefault();
        return;
      }
      if (e.key === "ArrowUp") {
        mapScreen.panBy(0, -KEY_PAN_STEP);
        e.preventDefault();
        return;
      }
      if (e.key === "ArrowDown") {
        mapScreen.panBy(0, KEY_PAN_STEP);
        e.preventDefault();
        return;
      }
      const order = mapScreen.reachableOrder(latest.run);
      let id: number | undefined;
      if (/^[1-9]$/.test(e.key)) id = order[Number(e.key) - 1];
      else if (e.key === "Enter") id = order[0];
      if (id !== undefined) {
        post({ type: "choose-node", id });
        e.preventDefault();
      }
      return;
    }

    const consumed = dispatcher.key({ key: e.key, shiftKey: e.shiftKey }).consumed;
    if (consumed) {
      e.preventDefault();
      syncFocus();
      return;
    }
    if (latest === null || latest.mode !== "combat") return;
    if (/^[0-9]$/.test(e.key)) {
      combatActions.appendDigit(Number(e.key));
      e.preventDefault();
    } else if (e.key === "Backspace") {
      combatActions.backspace();
      e.preventDefault();
    } else if (e.key === "Enter") {
      combatActions.submit();
      e.preventDefault();
    } else {
      const pressed = e.key.toUpperCase();
      const kind = LIFELINE_KINDS.find((k) => strings.lifelineKey[k] === pressed);
      if (kind !== undefined) {
        combatActions.useLifeline(kind);
        e.preventDefault();
      }
    }
  });

  post(initMessage());

  const CARD_INSET = 24;

  const timers = profile.timers;

  function frame(): void {
    profile.beginFrame();
    renderer.beginFrame();
    const now = performance.now();
    if (held !== null && now >= held.until) held = null;
    if (latest !== null) {
      const snapshot = latest;
      const combat = held !== null ? held.view : snapshot.mode === "combat" ? snapshot.combat : null;
      if (combat === null && snapshot.mode === "map") {
        surface.begin();
        mapScreen.render(surface, snapshot.run, hoverId, canvas.clientWidth, canvas.clientHeight, locale, strings);
        surface.end();
        mirror?.update(null);
        mapMirror?.update(snapshot.run, strings, mapScreen.reachableOrder(snapshot.run));
      } else {
        mapMirror?.clear();
        const root = combat !== null ? combatScreen.root : currentWidgetRoot();
        if (root !== null) {
          let changed = false;
          const t0 = PROFILE ? performance.now() : 0;
          if (combat !== null) {
            changed = combatScreen.refresh(combat, typedValue, snapshot.run.lifelines);
          } else if (snapshot.mode === "level_up") {
            changed = levelUpScreen.refresh(snapshot.offers);
          } else if (snapshot.mode === "rest") {
            changed = restScreen.refresh(snapshot.heal);
          } else if (snapshot.mode === "loot") {
            changed = lootScreen.refresh(snapshot.offers);
          } else if (snapshot.mode === "choose_class") {
            changed = classScreen.refresh(snapshot.run.classes ?? FRESH_CLASS_RECORD);
          } else if (snapshot.mode === "run_won" || snapshot.mode === "run_lost") {
            changed = runOverScreen.refresh(snapshot.mode, snapshot.run);
          }
          const t1 = PROFILE ? performance.now() : 0;
          if (combat !== null) {
            computeLayout(root, 0, 0, MATE_THEME, { width: canvas.clientWidth, height: canvas.clientHeight });
          } else {
            computeLayout(root, 0, 0, MATE_THEME);
            const cardW = root.rect.width;
            const cardH = root.rect.height;
            const x = Math.max(CARD_INSET, Math.round((canvas.clientWidth - cardW) / 2));
            const y = Math.max(CARD_INSET, Math.round((canvas.clientHeight - cardH) / 2));
            computeLayout(root, x, y, MATE_THEME);
          }
          const t2 = PROFILE ? performance.now() : 0;
          surface.begin();
          const reducedMotion = REDUCED_MOTION.matches;
          if (combat !== null) {
            combatScreen.drawScene(surface, combat, canvas.clientWidth, canvas.clientHeight, now, reducedMotion);
          }
          renderTree(surface, root, MATE_THEME);
          if (combat !== null) {
            combatScreen.drawBars(surface);
            combatScreen.drawFx(surface, combat, now, reducedMotion);
          }
          surface.end();
          const t3 = PROFILE ? performance.now() : 0;
          if (changed) mirror?.update(root);
          if (PROFILE) {
            timers.add("ui.refresh", t1 - t0);
            timers.add("ui.layout", t2 - t1);
            timers.add("ui.draw", t3 - t2);
            timers.add("ui.mirror", performance.now() - t3);
          }
        }
      }
    }
    renderer.endFrame();
    profile.endFrame({ drawGroups: renderer.lastDrawStats?.groups, uiQuads: renderer.lastUiFlush?.quads });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  profile.start();
  if (BENCH)
    runBench(
      profile,
      mateBenchScene(post, () => latest),
    );
}

if (import.meta.env.DEV && new URLSearchParams(location.search).has("card")) {
  void import("./card").then((m) => m.runCard(canvas));
} else {
  void main();
}
