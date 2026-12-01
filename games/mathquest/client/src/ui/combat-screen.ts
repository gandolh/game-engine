import { box, button, label, panel } from "@engine/ui";
import type { ButtonNode, ButtonState, ContainerNode, LabelNode, Rect, UINode, UISurface } from "@engine/ui";
import type {
  CombatAction,
  CombatSnapshot,
  EnemySprite,
  LifelineCharges,
  LifelineKind,
  MathTopic,
} from "@mathquest/sim-core";
import { LIFELINE_KINDS } from "@mathquest/sim-core";
import { MATE_PAL } from "../render/mate-palette";
import type { Strings } from "../strings";
import { ENEMY_SPRITE_DRAW, drawHero } from "./sprites";

const HP_BAR_WIDTH = 200;
const HP_BAR_HEIGHT = 12;
const CHOICE_SLOTS = 3;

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
  drawScene(surface: UISurface, snapshot: CombatSnapshot, viewW: number, viewH: number): void;
  drawBars(surface: UISurface): void;
  drawFx(surface: UISurface, snapshot: CombatSnapshot): void;
}

export function createCombatScreen(actions: CombatScreenActions, strings: Strings): CombatScreen {
  const gradeLbl = label("", { color: MATE_PAL.gold });

  const enemyNameLbl = label("", { color: MATE_PAL.cream, scale: 2 });
  const enemyTitleLbl = label("", { color: MATE_PAL.steel });
  const enemyHpBar = makeHpBar(MATE_PAL.red);
  const enemyHpLbl = label("", { color: MATE_PAL.cream });
  const enemyIntentLbl = label("", { color: MATE_PAL.gold });
  const enemyBox = panel({ direction: "column", gap: 4 }, [
    enemyNameLbl,
    enemyTitleLbl,
    box({ direction: "row", gap: 8, align: "center" }, [enemyHpBar.track, enemyHpLbl]),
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
  const warriorBox = panel({ direction: "column", gap: 4 }, [
    warriorNameLbl,
    box({ direction: "row", gap: 8, align: "center" }, [warriorHpBar.track, warriorHpLbl]),
    warriorBlockLbl,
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

  function refresh(snapshot: CombatSnapshot, typedValue: string, lifelines: LifelineCharges): boolean {
    changed = false;

    if (setText(enemyNameLbl, snapshot.enemy.name)) changed = true;
    if (setText(enemyTitleLbl, snapshot.enemy.title)) changed = true;
    if (setHpBar(enemyHpBar, snapshot.enemy.hp, snapshot.enemy.maxHp)) changed = true;
    enemyHpBar.fillColor = hpColor(snapshot.enemy.hp, snapshot.enemy.maxHp);
    if (setText(enemyHpLbl, `${snapshot.enemy.hp}/${snapshot.enemy.maxHp}`)) changed = true;
    const intentText = snapshot.phase === "await_action" ? `${strings.enemyIntentPrefix} ${snapshot.enemy.intent}` : "";
    if (setText(enemyIntentLbl, intentText)) changed = true;

    if (setHpBar(warriorHpBar, snapshot.warrior.hp, snapshot.warrior.maxHp)) changed = true;
    warriorHpBar.fillColor = hpColor(snapshot.warrior.hp, snapshot.warrior.maxHp);
    if (setText(warriorHpLbl, `${snapshot.warrior.hp}/${snapshot.warrior.maxHp}`)) changed = true;
    const blockText = snapshot.warrior.block > 0 ? `${strings.warriorBlockPrefix} ${snapshot.warrior.block}` : "";
    if (setText(warriorBlockLbl, blockText)) changed = true;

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

  function drawScene(surface: UISurface, snapshot: CombatSnapshot, viewW: number, viewH: number): void {
    const skyTop = topBar.rect.height > 0 ? topBar.rect.y + topBar.rect.height : 40;
    const groundTop = commandBox.rect.height > 0 ? commandBox.rect.y : viewH * 0.7;
    drawBattle(surface, viewW, viewH, skyTop, groundTop, snapshot.enemy.sprite, snapshot.enemy.maxHp);
    surface.rect(0, 0, viewW, skyTop, MATE_PAL.ink, 0.5);
  }

  function drawFx(surface: UISurface, snapshot: CombatSnapshot): void {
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

  return { root, refresh, drawScene, drawBars, drawFx };
}

export function drawBattle(
  surface: UISurface,
  viewW: number,
  viewH: number,
  skyTop: number,
  groundTop: number,
  enemySprite: EnemySprite,
  enemyMaxHp: number,
): void {
  const playH = Math.max(80, groundTop - skyTop);
  const horizonY = skyTop + playH * 0.6;

  surface.rect(0, 0, viewW, viewH, MATE_PAL.skyBlue);
  surface.rect(0, skyTop, viewW, playH * 0.6, MATE_PAL.skyBlue);
  surface.rect(0, skyTop + playH * 0.44, viewW, playH * 0.16, MATE_PAL.silver, 0.1);
  drawCloud(surface, viewW * 0.2, skyTop + playH * 0.16, playH * 0.05);
  drawCloud(surface, viewW * 0.78, skyTop + playH * 0.1, playH * 0.045);
  drawCloud(surface, viewW * 0.52, skyTop + playH * 0.26, playH * 0.04);

  surface.rect(0, horizonY, viewW, groundTop - horizonY, MATE_PAL.greenMid);
  surface.rect(0, horizonY, viewW, Math.max(2, playH * 0.02), MATE_PAL.green);
  surface.rect(0, groundTop - Math.max(3, playH * 0.06), viewW, Math.max(3, playH * 0.06), MATE_PAL.greenDark);

  const enemyCx = viewW * 0.7;
  const enemyCy = skyTop + playH * 0.44;
  const heroCx = viewW * 0.28;
  const heroCy = groundTop - playH * 0.12;
  const platRx = Math.min(viewW * 0.15, 150);

  drawPlatform(surface, enemyCx, enemyCy, platRx * 0.9, platRx * 0.28);
  drawPlatform(surface, heroCx, heroCy, platRx, platRx * 0.3);

  const enemyU = Math.max(2.4, (playH * 0.4) / 22) * (1 + (enemyMaxHp - 24) / 90);
  const heroU = Math.max(2.4, (playH * 0.34) / 28);
  ENEMY_SPRITE_DRAW[enemySprite](surface, enemyCx, enemyCy + platRx * 0.14, enemyU);
  drawHero(surface, heroCx, heroCy + platRx * 0.16, heroU);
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
