import { box, button, drawText, label, layoutText, measureText, panel } from "@engine/ui";
import type { ButtonNode, ButtonState, ContainerNode, LabelNode, Rect, UINode, UISurface } from "@engine/ui";
import type {
  CombatAction,
  CombatSnapshot,
  EnemySprite,
  GameSnapshot,
  LifelineCharges,
  LifelineKind,
  IntentKind,
  MathTopic,
} from "@mathquest/sim-core";
import { FOURTH_DOUBLE_EVERY, LIFELINE_KINDS } from "@mathquest/sim-core";
import { MATE_PAL } from "../render/mate-palette";
import type { Strings } from "../strings";
import {
  NUMBER_RISE_PX,
  NUMBER_SCALE,
  detectFxEvents,
  planFx,
  sampleFx,
  type BattleFx,
  type FxNumber,
  type FxTimeline,
} from "./combat-fx";
import { ENEMY_SPRITE_DRAW, drawHero, enemyTop, heroTop } from "./sprites";

const HP_BAR_WIDTH = 200;
const HP_BAR_HEIGHT = 12;
const CHOICE_SLOTS = 3;
const NUMBER_GAP = 6;
const NUMBER_ROW_GAP = 6;
const NUMBER_OUTLINE: readonly (readonly [number, number])[] = [
  [-2, -2],
  [0, -2],
  [2, -2],
  [-2, 0],
  [2, 0],
  [-2, 2],
  [0, 2],
  [2, 2],
];

/** A strike in gold, a heavy hit in red ("use Scut now"), a guard in the block's sky blue. */
export const INTENT_COLOR: Record<IntentKind, string> = {
  strike: MATE_PAL.gold,
  heavy: MATE_PAL.red,
  guard: MATE_PAL.skyBlue,
};

const TOPIC_ACCENT: Record<MathTopic, string> = {
  addition: MATE_PAL.green,
  subtraction: MATE_PAL.skyBlue,
  multiplication: MATE_PAL.gold,
  comparison: MATE_PAL.hotPink,
};
export const TILE_COLORS: readonly string[] = [MATE_PAL.hotPink, MATE_PAL.gold, MATE_PAL.green];

export interface CombatScreenActions {
  chooseAction(action: CombatAction): void;
  appendDigit(digit: number): void;
  backspace(): void;
  submit(): void;
  submitChoice(index: number): void;
  acknowledgeTeach(): void;
  useLifeline(kind: LifelineKind): void;
  restart(): void;
}

interface HpBar {
  readonly track: ContainerNode;
  readonly fill: ContainerNode;
  fillColor: string;
}

function makeHpBar(fillColor: string): HpBar {
  const fill = box({ width: 0, height: HP_BAR_HEIGHT }, []);
  const track = box({ width: HP_BAR_WIDTH, height: HP_BAR_HEIGHT, padding: 0 }, [fill]);
  return { track, fill, fillColor };
}

function setHpBar(bar: HpBar, hp: number, maxHp: number): boolean {
  const pct = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
  const width = Math.round(HP_BAR_WIDTH * pct);
  if (bar.fill.layout.width === width) return false;
  bar.fill.layout = { ...bar.fill.layout, width };
  return true;
}

function hpColor(hp: number, maxHp: number): string {
  const pct = maxHp > 0 ? hp / maxHp : 0;
  return pct > 0.5 ? MATE_PAL.green : pct > 0.2 ? MATE_PAL.gold : MATE_PAL.red;
}

function setText(lbl: LabelNode, text: string): boolean {
  if (lbl.text === text) return false;
  lbl.text = text;
  return true;
}

function setState(btn: ButtonNode, state: ButtonState): boolean {
  if (btn.state === state) return false;
  btn.state = state;
  return true;
}

function sameChildren(container: ContainerNode, next: readonly UINode[]): boolean {
  return container.children.length === next.length && container.children.every((c, i) => c === next[i]);
}

export interface CombatScreen {
  readonly root: ContainerNode;
  refresh(snapshot: CombatSnapshot, typedValue: string, lifelines: LifelineCharges): boolean;
  observe(snapshot: GameSnapshot, nowMs: number): void;
  drawScene(
    surface: UISurface,
    snapshot: CombatSnapshot,
    viewW: number,
    viewH: number,
    nowMs: number,
    reducedMotion: boolean,
  ): void;
  drawBars(surface: UISurface): void;
  drawFx(surface: UISurface, snapshot: CombatSnapshot, nowMs: number, reducedMotion: boolean): void;
}

export function createCombatScreen(actions: CombatScreenActions, strings: Strings): CombatScreen {
  const gradeLbl = label("", { color: MATE_PAL.gold });

  const enemyNameLbl = label("", { color: MATE_PAL.cream, scale: 2 });
  const enemyTitleLbl = label("", { color: MATE_PAL.steel });
  const enemyHpBar = makeHpBar(MATE_PAL.red);
  const enemyHpLbl = label("", { color: MATE_PAL.cream });
  const enemyBlockLbl = label("", { color: MATE_PAL.skyBlue });
  const enemyIntentLbl = label("", { color: MATE_PAL.gold });
  const enemyBox = panel({ direction: "column", gap: 4 }, [
    enemyNameLbl,
    enemyTitleLbl,
    box({ direction: "row", gap: 8, align: "center" }, [enemyHpBar.track, enemyHpLbl]),
    enemyBlockLbl,
    enemyIntentLbl,
  ]);
  const enemyRow = box({ direction: "row", padding: { top: 12, left: 16, right: 16, bottom: 0 } }, [
    enemyBox,
    box({ grow: 1 }, []),
  ]);

  const warriorNameLbl = label(strings.heroName, { color: MATE_PAL.cream, scale: 2 });
  const warriorHpBar = makeHpBar(MATE_PAL.green);
  const warriorHpLbl = label("", { color: MATE_PAL.cream });
  const warriorBlockLbl = label("", { color: MATE_PAL.skyBlue });
  const charmCountLbl = label("", { color: MATE_PAL.cyan });
  const warriorBox = panel({ direction: "column", gap: 4 }, [
    warriorNameLbl,
    box({ direction: "row", gap: 8, align: "center" }, [warriorHpBar.track, warriorHpLbl]),
    warriorBlockLbl,
    charmCountLbl,
  ]);
  const warriorRow = box({ direction: "row", padding: { top: 0, left: 16, right: 16, bottom: 6 } }, [
    box({ grow: 1 }, []),
    warriorBox,
  ]);

  const midGrow = box({ grow: 1 }, []);

  const playerCueLbl = label("", { color: MATE_PAL.yellow });
  const enemyCueLbl = label("", { color: MATE_PAL.salmon });
  const turnLbl = label("", { color: MATE_PAL.steel });

  const attackBtn = button(strings.actionLabel.attack, { onActivate: () => actions.chooseAction("attack") });
  const healBtn = button(strings.actionLabel.heal, { onActivate: () => actions.chooseAction("heal") });
  const shieldBtn = button(strings.actionLabel.shield, { onActivate: () => actions.chooseAction("shield") });
  const actionMenu = box({ direction: "row", gap: 8 }, [attackBtn, healBtn, shieldBtn]);

  const topicChip = label("", { color: MATE_PAL.cream });
  const promptLbl = label("", { color: MATE_PAL.white, scale: 3 });
  const promptBanner = panel(
    { direction: "column", align: "center", padding: { top: 14, left: 20, right: 20, bottom: 12 } },
    [promptLbl],
  );

  const typedLbl = label(strings.typedPlaceholder, { color: MATE_PAL.cyan, scale: 3 });
  const answerDisplay = panel(
    { direction: "row", align: "center", padding: { top: 6, left: 24, right: 24, bottom: 6 } },
    [typedLbl],
  );

  function digitBtn(d: number): ButtonNode {
    return button(String(d), { onActivate: () => actions.appendDigit(d), scale: 2 });
  }
  const backspaceBtn = button(strings.backspace, { onActivate: () => actions.backspace(), scale: 2 });
  const enterBtn = button(strings.submit, { onActivate: () => actions.submit(), scale: 2 });
  const digitBtns = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(digitBtn);
  const keypad = box({ direction: "column", gap: 6, align: "center" }, [
    box({ direction: "row", gap: 6 }, [digitBtns[0]!, digitBtns[1]!, digitBtns[2]!]),
    box({ direction: "row", gap: 6 }, [digitBtns[3]!, digitBtns[4]!, digitBtns[5]!]),
    box({ direction: "row", gap: 6 }, [digitBtns[6]!, digitBtns[7]!, digitBtns[8]!]),
    box({ direction: "row", gap: 6 }, [backspaceBtn, digitBtns[9]!, enterBtn]),
  ]);
  const typedGroup = box({ direction: "column", gap: 10, align: "center" }, [answerDisplay, keypad]);

  const choiceBtns: ButtonNode[] = Array.from({ length: CHOICE_SLOTS }, (_, i) =>
    button("", { onActivate: () => actions.submitChoice(i), scale: 3 }),
  );
  const choiceRow = box({ direction: "row", gap: 16, align: "center" }, choiceBtns);

  const hintLbl = label("", { color: MATE_PAL.gold, maxWidth: 420 });
  const hintArea = box({ direction: "column", gap: 0, align: "center" }, []);

  const inputArea = box({ direction: "column", gap: 4, align: "center" }, []);

  const lifelineBtns: Record<LifelineKind, ButtonNode> = {
    hint: button("", { onActivate: () => actions.useLifeline("hint") }),
    fifty: button("", { onActivate: () => actions.useLifeline("fifty") }),
    skip: button("", { onActivate: () => actions.useLifeline("skip") }),
  };
  const lifelineBar = box(
    { direction: "row", gap: 8 },
    LIFELINE_KINDS.map((kind) => lifelineBtns[kind]),
  );

  const questionColumn = box({ direction: "column", gap: 10, align: "center" }, [
    topicChip,
    promptBanner,
    hintArea,
    lifelineBar,
  ]);
  const problemPanel = box({ direction: "row", gap: 28, align: "center" }, [questionColumn, inputArea]);

  const teachTitleLbl = label(strings.teachTitle, { color: MATE_PAL.gold });
  const teachTextLbl = label("", { color: MATE_PAL.cream, maxWidth: 320 });
  const continueBtn = button(strings.continueLabel, { onActivate: () => actions.acknowledgeTeach() });
  const teachCard = box({ direction: "column", gap: 8 }, [teachTitleLbl, teachTextLbl, continueBtn]);

  const answerArea = box({ direction: "column", gap: 10, align: "center" }, [problemPanel]);

  const dynamicArea = box({ direction: "column", gap: 8 }, []);

  const bannerLbl = label("", { color: MATE_PAL.gold, scale: 3 });
  const restartBtn = button(strings.restart, { onActivate: () => actions.restart() });
  const bannerBox = box({ direction: "column", gap: 12, align: "center" }, [bannerLbl, restartBtn]);
  const bannerArea = box({ direction: "column", gap: 0 }, []);

  const messageLine = box({ direction: "row", gap: 16, align: "center" }, [turnLbl, playerCueLbl, enemyCueLbl]);
  const commandBox = panel({ direction: "column", gap: 8, padding: 14, align: "center" }, [
    messageLine,
    dynamicArea,
    bannerArea,
  ]);

  const titleLbl = label(strings.title, { color: MATE_PAL.gold });
  const topBar = box({ direction: "row", align: "center", padding: { top: 8, left: 16, right: 16, bottom: 4 } }, [
    titleLbl,
    box({ grow: 1 }, []),
    gradeLbl,
  ]);
  const root = box({ direction: "column", align: "stretch", gap: 0, padding: 0 }, [
    topBar,
    enemyRow,
    midGrow,
    warriorRow,
    commandBox,
  ]);

  let changed = false;
  let firstRefresh = true;
  let previous: GameSnapshot | null = null;
  let timeline: FxTimeline | null = null;
  let scene: { viewW: number; skyTop: number; groundTop: number } | null = null;

  function observe(snapshot: GameSnapshot, nowMs: number): void {
    const events = detectFxEvents(previous, snapshot);
    if (snapshot.mode === "combat" && previous?.mode !== "combat") timeline = null;
    previous = snapshot;
    if (events.length > 0) timeline = planFx(events, nowMs);
  }

  function refresh(snapshot: CombatSnapshot, typedValue: string, lifelines: LifelineCharges): boolean {
    changed = false;

    if (setText(enemyNameLbl, snapshot.enemy.name)) changed = true;
    if (setText(enemyTitleLbl, snapshot.enemy.title)) changed = true;
    if (setHpBar(enemyHpBar, snapshot.enemy.hp, snapshot.enemy.maxHp)) changed = true;
    enemyHpBar.fillColor = hpColor(snapshot.enemy.hp, snapshot.enemy.maxHp);
    if (setText(enemyHpLbl, `${snapshot.enemy.hp}/${snapshot.enemy.maxHp}`)) changed = true;
    const alive = snapshot.phase === "await_action" || snapshot.phase === "await_answer" || snapshot.phase === "teach";
    const intentText = alive ? strings.intentLabel(snapshot.enemy.intentKind, snapshot.enemy.intent) : "";
    if (setText(enemyIntentLbl, intentText)) changed = true;
    enemyIntentLbl.color = INTENT_COLOR[snapshot.enemy.intentKind];
    const enemyBlockText = snapshot.enemy.block > 0 ? `${strings.blockPrefix} ${snapshot.enemy.block}` : "";
    if (setText(enemyBlockLbl, enemyBlockText)) changed = true;

    if (setHpBar(warriorHpBar, snapshot.warrior.hp, snapshot.warrior.maxHp)) changed = true;
    warriorHpBar.fillColor = hpColor(snapshot.warrior.hp, snapshot.warrior.maxHp);
    if (setText(warriorHpLbl, `${snapshot.warrior.hp}/${snapshot.warrior.maxHp}`)) changed = true;
    const blockText = snapshot.warrior.block > 0 ? `${strings.blockPrefix} ${snapshot.warrior.block}` : "";
    if (setText(warriorBlockLbl, blockText)) changed = true;
    const count = snapshot.fourthDoubleCount;
    const countText = count !== null ? strings.fourthDoubleCount(count, FOURTH_DOUBLE_EVERY) : "";
    if (setText(charmCountLbl, countText)) changed = true;

    if (setText(turnLbl, strings.turnLabel(snapshot.turn))) changed = true;
    if (setText(playerCueLbl, strings.playerResultCue(snapshot.lastPlayer))) changed = true;
    if (setText(enemyCueLbl, strings.enemyResultCue(snapshot.lastEnemy, snapshot.enemy.name))) changed = true;

    if (setText(gradeLbl, strings.gradeReadout(snapshot.grade))) changed = true;

    if (snapshot.phase === "await_answer" && snapshot.problem !== null) {
      const problem = snapshot.problem;
      if (setText(promptLbl, problem.prompt)) changed = true;
      if (setText(topicChip, strings.topicName[problem.topic])) changed = true;
      topicChip.color = TOPIC_ACCENT[problem.topic];

      if (problem.kind === "typed") {
        if (!sameChildren(inputArea, [typedGroup])) {
          inputArea.children = [typedGroup];
          changed = true;
        }
        const shown = typedValue.length > 0 ? typedValue : strings.typedPlaceholder;
        if (setText(typedLbl, shown)) changed = true;
      } else {
        if (!sameChildren(inputArea, [choiceRow])) {
          inputArea.children = [choiceRow];
          changed = true;
        }
        for (let i = 0; i < CHOICE_SLOTS; i++) {
          const nextLabel = problem.choices[i] ?? "";
          if (choiceBtns[i]!.label !== nextLabel) {
            choiceBtns[i]!.label = nextLabel;
            changed = true;
          }
          const nextState: ButtonState = problem.disabledChoices.includes(i) ? "disabled" : "normal";
          if (setState(choiceBtns[i]!, nextState)) changed = true;
        }
      }

      const nextHintChildren: UINode[] = snapshot.hint !== null ? [hintLbl] : [];
      if (!sameChildren(hintArea, nextHintChildren)) {
        hintArea.children = nextHintChildren;
        changed = true;
      }
      if (snapshot.hint !== null) {
        if (setText(hintLbl, `${strings.hintPrefix} ${snapshot.hint}`)) changed = true;
      }
    } else if (hintArea.children.length > 0) {
      hintArea.children = [];
      changed = true;
    }

    {
      const problem = snapshot.problem;
      const fiftyAlreadyUsed = problem !== null && problem.kind === "choice" && problem.disabledChoices.length > 0;
      const hintAlreadyUsed = snapshot.hint !== null;
      const fiftyAppliesToTyped = problem !== null && problem.kind === "typed";
      for (const kind of LIFELINE_KINDS) {
        const btn = lifelineBtns[kind];
        const nextLabel = strings.lifelineLabel(kind, lifelines[kind]);
        if (btn.label !== nextLabel) {
          btn.label = nextLabel;
          changed = true;
        }
        const outOfCharges = lifelines[kind] <= 0;
        const alreadyUsed = (kind === "hint" && hintAlreadyUsed) || (kind === "fifty" && fiftyAlreadyUsed);
        const disabled = outOfCharges || alreadyUsed || (kind === "fifty" && fiftyAppliesToTyped);
        if (setState(btn, disabled ? "disabled" : "normal")) changed = true;
      }
    }

    if (snapshot.phase === "teach") {
      if (setText(teachTextLbl, snapshot.teach ?? "")) changed = true;
    }

    const nextDynamicChildren: ContainerNode[] =
      snapshot.phase === "await_action"
        ? [actionMenu]
        : snapshot.phase === "await_answer"
          ? [answerArea]
          : snapshot.phase === "teach"
            ? [teachCard]
            : [];
    if (!sameChildren(dynamicArea, nextDynamicChildren)) {
      dynamicArea.children = nextDynamicChildren;
      changed = true;
    }

    const isOver = snapshot.phase === "won" || snapshot.phase === "lost";
    if (isOver) setText(bannerLbl, snapshot.phase === "won" ? strings.won : strings.lost);
    const nextBannerChildren: ContainerNode[] = isOver ? [bannerBox] : [];
    if (!sameChildren(bannerArea, nextBannerChildren)) {
      bannerArea.children = nextBannerChildren;
      changed = true;
    }

    const result = changed || firstRefresh;
    firstRefresh = false;
    return result;
  }

  function drawBars(surface: UISurface): void {
    const drawOne = (bar: HpBar): void => {
      const { x, y, width, height } = bar.track.rect;
      surface.rect(x, y, width, height, MATE_PAL.navy);
      const { width: fw } = bar.fill.rect;
      if (fw > 0) surface.rect(x, y, fw, height, bar.fillColor);
    };
    drawOne(enemyHpBar);
    drawOne(warriorHpBar);
  }

  function drawScene(
    surface: UISurface,
    snapshot: CombatSnapshot,
    viewW: number,
    viewH: number,
    nowMs: number,
    reducedMotion: boolean,
  ): void {
    const skyTop = topBar.rect.height > 0 ? topBar.rect.y + topBar.rect.height : 40;
    const groundTop = commandBox.rect.height > 0 ? commandBox.rect.y : viewH * 0.7;
    scene = { viewW, skyTop, groundTop };
    const fx = timeline === null ? undefined : sampleFx(timeline, nowMs, reducedMotion);
    drawBattle(surface, viewW, viewH, skyTop, groundTop, snapshot.enemy.sprite, snapshot.enemy.maxHp, fx);
    surface.rect(0, 0, viewW, skyTop, MATE_PAL.ink, 0.5);
  }

  function drawFx(surface: UISurface, snapshot: CombatSnapshot, nowMs: number, reducedMotion: boolean): void {
    drawProblemFrame(surface, snapshot);
    drawNumbers(surface, snapshot, nowMs, reducedMotion);
  }

  function drawNumbers(surface: UISurface, snapshot: CombatSnapshot, nowMs: number, reducedMotion: boolean): void {
    if (timeline === null || scene === null) return;
    const { numbers } = sampleFx(timeline, nowMs, reducedMotion);
    if (numbers.length === 0) return;
    const g = battleGeometry(scene.viewW, scene.skyTop, scene.groundTop, snapshot.enemy.maxHp);
    const text = { scale: NUMBER_SCALE };
    const lineH = layoutText("0", text).lineHeight;
    const space = measureText(" ", text);
    for (const line of numberLines(numbers)) {
      const first = line[0];
      if (first === undefined) continue;
      const hero = first.target === "hero";
      const cx = hero ? g.heroCx : g.enemyCx;
      const top = hero ? heroTop(g.heroBaseY, g.heroU) : enemyTop(snapshot.enemy.sprite, g.enemyBaseY, g.enemyU);
      const above = lineH + (lineH + NUMBER_ROW_GAP) * first.row;
      const lowest = Math.max(top - NUMBER_GAP, scene.skyTop + NUMBER_GAP + above + NUMBER_RISE_PX);
      const y = Math.round(lowest - above - first.rise);
      const widths = line.map((n) => measureText(n.text, text));
      let x = Math.round(cx - (widths.reduce((a, b) => a + b, 0) + space * (line.length - 1)) / 2);
      line.forEach((n, i) => {
        const opts = { ...text, alpha: n.alpha };
        for (const [ox, oy] of NUMBER_OUTLINE)
          drawText(surface, n.text, x + ox, y + oy, { ...opts, color: MATE_PAL.ink });
        drawText(surface, n.text, x, y, { ...opts, color: n.color });
        x += (widths[i] ?? 0) + space;
      });
    }
  }

  function drawProblemFrame(surface: UISurface, snapshot: CombatSnapshot): void {
    if (snapshot.phase !== "await_answer" || snapshot.problem === null) return;
    const problem = snapshot.problem;
    const accent = TOPIC_ACCENT[problem.topic];
    const br = promptBanner.rect;
    if (br.width > 0) surface.rect(br.x + 1, br.y + 1, br.width - 2, 5, accent);
    if (problem.kind === "choice") {
      for (let i = 0; i < CHOICE_SLOTS; i++) {
        const btn = choiceBtns[i]!;
        if (btn.label.length === 0 || btn.rect.width === 0) continue;
        const eliminated = problem.disabledChoices.includes(i);
        drawTileFrame(
          surface,
          btn.rect,
          eliminated ? MATE_PAL.crimson : TILE_COLORS[i % TILE_COLORS.length]!,
          eliminated,
        );
      }
    }
  }

  return { root, refresh, observe, drawScene, drawBars, drawFx };
}

function numberLines(numbers: readonly FxNumber[]): FxNumber[][] {
  const lines = new Map<string, FxNumber[]>();
  for (const n of numbers) {
    const key = `${n.target}:${n.row}`;
    const line = lines.get(key);
    if (line === undefined) lines.set(key, [n]);
    else line.push(n);
  }
  return [...lines.values()];
}

interface BattleGeometry {
  readonly playH: number;
  readonly horizonY: number;
  readonly platRx: number;
  readonly enemyCx: number;
  readonly enemyCy: number;
  readonly enemyBaseY: number;
  readonly enemyU: number;
  readonly heroCx: number;
  readonly heroCy: number;
  readonly heroBaseY: number;
  readonly heroU: number;
}

function battleGeometry(viewW: number, skyTop: number, groundTop: number, enemyMaxHp: number): BattleGeometry {
  const playH = Math.max(80, groundTop - skyTop);
  const platRx = Math.min(viewW * 0.15, 150);
  const enemyCy = skyTop + playH * 0.44;
  const heroCy = groundTop - playH * 0.12;
  return {
    playH,
    horizonY: skyTop + playH * 0.6,
    platRx,
    enemyCx: viewW * 0.7,
    enemyCy,
    enemyBaseY: enemyCy + platRx * 0.14,
    enemyU: Math.max(2.4, (playH * 0.4) / 22) * (1 + (enemyMaxHp - 24) / 90),
    heroCx: viewW * 0.28,
    heroCy,
    heroBaseY: heroCy + platRx * 0.16,
    heroU: Math.max(2.4, (playH * 0.34) / 28),
  };
}

export function drawBattle(
  surface: UISurface,
  viewW: number,
  viewH: number,
  skyTop: number,
  groundTop: number,
  enemySprite: EnemySprite,
  enemyMaxHp: number,
  fx?: BattleFx,
): void {
  const g = battleGeometry(viewW, skyTop, groundTop, enemyMaxHp);
  const { playH, horizonY, platRx } = g;
  const ox = fx?.shakeX ?? 0;
  const oy = fx?.shakeY ?? 0;
  const padX = Math.ceil(Math.abs(ox));
  const padY = Math.ceil(Math.abs(oy));
  const bandX = ox - padX;
  const bandW = viewW + 2 * padX;

  surface.rect(0, 0, viewW, viewH, MATE_PAL.skyBlue);
  surface.rect(bandX, skyTop + oy, bandW, playH * 0.6, MATE_PAL.skyBlue);
  surface.rect(bandX, skyTop + playH * 0.44 + oy, bandW, playH * 0.16, MATE_PAL.silver, 0.1);
  drawCloud(surface, viewW * 0.2 + ox, skyTop + playH * 0.16 + oy, playH * 0.05);
  drawCloud(surface, viewW * 0.78 + ox, skyTop + playH * 0.1 + oy, playH * 0.045);
  drawCloud(surface, viewW * 0.52 + ox, skyTop + playH * 0.26 + oy, playH * 0.04);

  const edgeH = Math.max(3, playH * 0.06);
  surface.rect(bandX, horizonY + oy, bandW, groundTop - horizonY + padY, MATE_PAL.greenMid);
  surface.rect(bandX, horizonY + oy, bandW, Math.max(2, playH * 0.02), MATE_PAL.green);
  surface.rect(bandX, groundTop - edgeH + oy, bandW, edgeH + padY, MATE_PAL.greenDark);

  drawPlatform(surface, g.enemyCx + ox, g.enemyCy + oy, platRx * 0.9, platRx * 0.28);
  drawPlatform(surface, g.heroCx + ox, g.heroCy + oy, platRx, platRx * 0.3);

  const enemyX = g.enemyCx + ox + (fx?.enemy.dx ?? 0);
  const heroX = g.heroCx + ox + (fx?.hero.dx ?? 0);
  ENEMY_SPRITE_DRAW[enemySprite](surface, enemyX, g.enemyBaseY + oy, g.enemyU, fx?.enemy.tint);
  drawHero(surface, heroX, g.heroBaseY + oy, g.heroU, fx?.hero.tint);
}

function drawTileFrame(surface: UISurface, rect: Rect, color: string, eliminated: boolean): void {
  const { x, y, width: w, height: h } = rect;
  const t = 3;
  surface.rect(x - t + 3, y - t + 4, w + 2 * t, h + 2 * t, MATE_PAL.ink, 0.3);
  surface.rect(x - t, y - t, w + 2 * t, t, color);
  surface.rect(x - t, y + h, w + 2 * t, t, color);
  surface.rect(x - t, y - t, t, h + 2 * t, color);
  surface.rect(x + w, y - t, t, h + 2 * t, color);
  if (eliminated) {
    surface.rect(x, y, w, h, MATE_PAL.ink, 0.5);
    surface.rect(x, y + h / 2 - 2, w, 4, MATE_PAL.crimson, 0.9);
  }
}

function drawPlatform(surface: UISurface, cx: number, cy: number, rx: number, ry: number): void {
  ellipse(surface, cx, cy + ry * 0.18, rx * 0.98, ry * 0.9, MATE_PAL.ink, 0.22);
  ellipse(surface, cx, cy, rx, ry, MATE_PAL.greenDark);
  ellipse(surface, cx, cy - ry * 0.25, rx * 0.94, ry * 0.6, MATE_PAL.green);
}

function ellipse(surface: UISurface, cx: number, cy: number, rx: number, ry: number, color: string, alpha = 1): void {
  const rows = Math.max(4, Math.round(ry * 2));
  const rh = (ry * 2) / rows;
  for (let i = 0; i < rows; i++) {
    const yy = cy - ry + i * rh;
    const t = (yy + rh / 2 - cy) / ry;
    const w = 2 * rx * Math.sqrt(Math.max(0, 1 - t * t));
    if (w > 1) surface.rect(cx - w / 2, yy, w, rh + 1, color, alpha);
  }
}

function drawCloud(surface: UISurface, cx: number, cy: number, r: number): void {
  surface.rect(cx - r * 2, cy - r * 0.5, r * 4, r, MATE_PAL.white, 0.5);
  surface.rect(cx - r * 1.2, cy - r, r * 2.4, r * 1.6, MATE_PAL.white, 0.5);
  surface.rect(cx + r * 0.4, cy - r * 1.2, r * 1.6, r * 1.4, MATE_PAL.white, 0.45);
}
