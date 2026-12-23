import type { SettlementTier, BuildingSnapshot, VillagerSnapshot } from "@citadel/sim-core";
import { FrameProfile, expSmooth } from "@engine/core";
import { computeLayout, renderTree, label, panelStart } from "@engine/ui";
import type { LabelNode } from "@engine/ui";
import { CITADEL_PAL as EDG } from "../render/citadel-palette";
import {
  fitCameraToCanvas,
  pushScene,
  pushGhost,
  pushLightPool,
  pushAmbientCrowd,
  pushWearOverlay,
  pushFire,
  pushCatchment,
  pushDisconnectedMarkers,
  cloudOptionsFor,
  transformOf,
  visibleTileWindow,
  WINDOW_PAD,
} from "../render/citadel-renderer";
import {
  syncAppearMap,
  appearTileKey,
  placementScale,
  easeQuad,
  PLACEMENT_EASE_MS,
  gaitOffset,
  villagerById,
  wellServedGlowQuads,
  wellServedPulse,
} from "../render/citadel-fx";
import { computeWash, dayFractionOf, nightFactorOf, emittersOf, lightPoolQuads } from "../render/atmosphere";
import { serviceTint, serviceCatchment, coverageByNeed, uncoveredHouseTiles } from "../render/coverage";
import { findSelected, villagersInside } from "../ui/selection";
import { MINIMAP_FACE } from "../ui/minimap";
import { CITADEL_THEME } from "../ui/citadel-theme";
import { VISUAL_DAY_TICKS } from "./constants";
import { canvas } from "./dom";
import { camera, renderer, iso } from "./renderer-state";
import { terrain } from "./terrain";
import { placementState } from "./placement-wiring";
import { pendingPlacements, PENDING_PLACEMENT_ALPHA } from "./pending-placements";
import {
  renderToggles,
  particles,
  smoke,
  fire,
  appearAt,
  burningSince,
  villagerInterp,
  villagerDrawContext,
  raiderInterp,
  weather,
  ambientCrowd,
} from "./fx";
import { toasts, occupancyBadges } from "./hud-wiring";
import {
  currentBuildings,
  currentVillagers,
  currentRaiders,
  tier,
  day,
  season,
  population,
  popCap,
  stockpiles,
  foodSurplus,
  happiness,
  paused,
  speed,
  isHost,
  threatLevel,
  nextRaidDay,
  defensiveStrength,
  keepPresent,
  keepSacked,
  activeFires,
  outbreakActive,
  sickVillagers,
  traderPresent,
  traderOffersList,
  peakTier,
  localPlayerId,
  latestSnapshot,
  lastSnapshotMs,
  snapshotIntervalMs,
  tick,
  CHARGE_BUILD_COST,
} from "./sim-client";
import { snapshotPhase, RENDER_DELAY_INTERVALS } from "../render/entity-interp";
import { debugOverlay } from "./debug-overlay-wiring";
import { hud, uiSurface, a11yMirror, siegeHud, siegeMirror } from "./hud-panels";
import { inspectPanel, inspectSelection, inspectMirror, closeInspect } from "./inspect";
import { buildBar, buildBarDispatcher, buildBarMirror, modeLabelText } from "./build-controls";
import { villagerPanel, villagerMirror, followId, followTarget } from "./follow";
import { settingsModal, settingsMirror } from "./settings";
import { newGameModal, newGameMirror, showLostTown } from "./new-game";
import { minimap } from "./minimap-wiring";
import { tileToCanvasCss } from "./screen-mapping";
import { coverageOverlay, lastUiX, lastUiY } from "./input";

let barLaidOutH = -1;
let barTopY = 0;

let siegeLaidOutSizeKey = "";

let lastFrameMs = 0;

let frameProfile = new FrameProfile({ game: "citadel", enabled: false });

export function setFrameProfile(profile: FrameProfile): void {
  frameProfile = profile;
}

let lastSyncedBuildings: readonly BuildingSnapshot[] | null = null;

const buildBarInfoLabel: LabelNode = label("", { muted: true });

export function loop(): void {
  frameProfile.beginFrame();
  showLostTown();
  const hudContentChanged =
    hud?.refresh({
      tier,
      day,
      season,
      population,
      popCap,
      stockpiles,
      foodSurplus,
      happiness,
      paused,
      speed,
      isHost,
    }) ?? false;
  const siegeContentChanged =
    siegeHud?.refresh({
      threatLevel,
      nextRaidDay,
      defensiveStrength,
      keepPresent,
      keepSacked,
      activeFires,
      outbreakActive,
      sickVillagers,
      modeText: modeLabelText,
    }) ?? false;

  const nowMs = performance.now();
  const timeSec = nowMs / 1000;
  const dt = lastFrameMs === 0 ? 0 : Math.min(0.1, (nowMs - lastFrameMs) / 1000);
  lastFrameMs = nowMs;

  const interpPhase = paused ? RENDER_DELAY_INTERVALS : snapshotPhase(nowMs, lastSnapshotMs, snapshotIntervalMs);

  for (const p of pendingPlacements.sync(currentBuildings, nowMs)) {
    appearAt.set(appearTileKey(p), nowMs - PLACEMENT_EASE_MS);
  }
  if (currentBuildings !== lastSyncedBuildings) {
    lastSyncedBuildings = currentBuildings;

    syncAppearMap(appearAt, currentBuildings, nowMs);

    const burningKeys = new Set<number>();
    for (const b of currentBuildings) {
      if (!b.burning && !b.onFire) continue;
      const key = appearTileKey(b);
      burningKeys.add(key);
      if (!burningSince.has(key)) burningSince.set(key, nowMs);
    }
    for (const key of burningSince.keys()) {
      if (!burningKeys.has(key)) burningSince.delete(key);
    }
  }

  if (followId !== null) {
    const fv = villagerById(currentVillagers, followId);
    if (fv !== null) {
      const fp = villagerInterp.positionOf(followId, interpPhase, fv.x, fv.y);
      const target = followTarget(iso, fp.x, fp.y);
      camera.setCenter(expSmooth(camera.centerX, target.x, 6, dt), expSmooth(camera.centerY, target.y, 6, dt));
    }
  }

  renderer.beginFrame();
  fitCameraToCanvas(camera, canvas.width, canvas.height, iso);

  const dayFraction = dayFractionOf(tick, VISUAL_DAY_TICKS);
  const nightFactor = nightFactorOf(dayFraction);

  const visibleWindow = visibleTileWindow(
    iso,
    camera.centerX,
    camera.centerY,
    camera.worldUnitsX,
    camera.worldUnitsY,
    1,
    WINDOW_PAD,
  );

  const villagerFx = {
    villagerYOffset: (v: VillagerSnapshot) => gaitOffset(timeSec, v.id, villagerInterp.isMoving(v.id)),
    villagerPos: (v: VillagerSnapshot) => villagerInterp.positionOf(v.id, interpPhase, v.x, v.y),
  };
  villagerDrawContext.nowMs = nowMs;
  villagerDrawContext.fx = villagerFx;

  pushScene(
    renderer,
    iso,
    {
      buildings: pendingPlacements.withPending(currentBuildings),
      villagers: currentVillagers,
      raiders: currentRaiders,
    },
    {
      building: (b, quad) => {
        if (pendingPlacements.isStamp(b)) return { quad, alpha: PENDING_PLACEMENT_ALPHA };
        const born = appearAt.get(appearTileKey(b));
        if (born === undefined) return { quad, alpha: 1 };
        const fx = placementScale(nowMs - born);
        return { quad: easeQuad(quad, fx), alpha: fx.alpha };
      },
      villagerYOffset: villagerFx.villagerYOffset,
      villagerPos: villagerFx.villagerPos,
      raiderPos: (r) => raiderInterp.positionOf(r.id, interpPhase, r.x, r.y),
    },
    nowMs,
    nightFactor,
    visibleWindow,
  );

  for (const b of currentBuildings) {
    if (!b.burning && !b.onFire) continue;
    const since = burningSince.get(appearTileKey(b)) ?? nowMs;
    pushWearOverlay(renderer, [b], nowMs - since);
  }

  pushFire(renderer, iso, currentBuildings, nowMs, nightFactor);

  if (renderToggles.lightPool) {
    pushLightPool(renderer, iso, lightPoolQuads(emittersOf(currentBuildings), nightFactor));
  }

  pushLightPool(renderer, iso, wellServedGlowQuads(currentBuildings, wellServedPulse(nowMs)));

  if (renderToggles.ambientCrowd) {
    if (latestSnapshot !== null) ambientCrowd.update(dt, latestSnapshot);
    pushAmbientCrowd(renderer, iso, ambientCrowd.quads());
  }

  const ghost = placementState.ghost();

  if (coverageOverlay) {
    // exported constant is what let the client silently disagree with the sim
    for (const grp of coverageByNeed(currentBuildings, terrain)) pushCatchment(renderer, iso, grp.tiles, grp.hex);
    const invited = uncoveredHouseTiles(currentBuildings);
    if (invited.length > 0) {
      const lit = Math.sin((nowMs / 1000) * ((Math.PI * 2) / 2.4)) > 0;
      const pulseTiles = invited.map((t) => ({ tx: t.tx, ty: t.ty, edge: lit }));
      pushCatchment(renderer, iso, pulseTiles, EDG.cream);
    }
  }
  if (placementState.mode === "place" && ghost !== null) {
    const cx = ghost.tileX + Math.floor(ghost.w / 2);
    const cy = ghost.tileY + Math.floor(ghost.h / 2);
    const ring = serviceCatchment(placementState.selectedType, cx, cy, terrain);
    if (ring.length > 0) {
      pushCatchment(renderer, iso, ring, serviceTint(placementState.selectedType));
    }
  }

  pushDisconnectedMarkers(renderer, iso, currentBuildings, nowMs);

  const dragging = (placementState.mode === "road" || placementState.mode === "wall") && placementState.isDraggingRoad;
  pushGhost(renderer, iso, ghost, dragging ? placementState.roadTilesWithValidity() : []);

  if (renderToggles.weather) {
    const halfX = camera.worldUnitsX / 2;
    const halfY = camera.worldUnitsY / 2;
    weather.update(dt, season, day, {
      left: camera.centerX - halfX,
      right: camera.centerX + halfX,
      top: camera.centerY - halfY,
      bottom: camera.centerY + halfY,
    });
  }

  if (renderToggles.smoke) smoke.update(currentBuildings, nowMs);
  if (renderToggles.smoke) fire.update(currentBuildings, nowMs);
  particles.update(dt);

  if (hud !== undefined && uiSurface !== undefined) {
    if (hudContentChanged) {
      computeLayout(hud.root, 8, 8);
      a11yMirror?.update(hud.root);
    }
    uiSurface.begin();
    renderTree(uiSurface, hud.root, CITADEL_THEME);

    const hudBottom = hud.root.rect.y + hud.root.rect.height;
    let siegeHudBottom = hudBottom;
    if (siegeHud !== undefined) {
      const siegeSizeKey = `${canvas.clientWidth}x${canvas.clientHeight}`;
      if (siegeContentChanged || siegeLaidOutSizeKey !== siegeSizeKey) {
        computeLayout(siegeHud.root, 8, Math.round(hudBottom + 4));
        siegeMirror?.update(siegeHud.root);
        siegeLaidOutSizeKey = siegeSizeKey;
      }
      renderTree(uiSurface, siegeHud.root, CITADEL_THEME);
      siegeHudBottom = siegeHud.root.rect.y + siegeHud.root.rect.height;
    }

    if (inspectPanel !== undefined && inspectSelection !== null) {
      const b = findSelected(currentBuildings, inspectSelection);
      if (b === null) {
        closeInspect();
      } else {
        const changed = inspectPanel.refresh({
          type: b.type,
          level: b.level,
          connected: b.connected,
          workerCount: b.workerCount,
          outputBuffer: b.outputBuffer,
          season,
          stockpiles: latestSnapshot?.stockpiles ?? {},
          peakTier: peakTier as SettlementTier,
          traderPresent,
          traderOffers: traderOffersList,
          villagersInside: villagersInside(b, currentVillagers).map((v) => v.id),
        });
        if (changed) {
          computeLayout(inspectPanel.root, 8, Math.round(siegeHudBottom + 8));
          inspectMirror?.update(inspectPanel.root);
        }
        renderTree(uiSurface, inspectPanel.root, CITADEL_THEME);
      }
    }

    if (villagerPanel !== undefined && followId !== null) {
      const fv = villagerById(currentVillagers, followId);
      if (fv !== null) {
        const changed = villagerPanel.refresh({
          id: fv.id,
          job: fv.job,
          fsm: fv.fsm,
          carryGood: fv.carryGood,
        });
        if (changed) {
          computeLayout(villagerPanel.root, 8, 380);
          villagerMirror?.update(villagerPanel.root);
        }
        renderTree(uiSurface, villagerPanel.root, CITADEL_THEME);
      }
    }

    if (buildBar !== undefined) {
      const barChanged = buildBar.refresh({
        mode: placementState.mode,
        selectedType: placementState.selectedType,
        peakTier: peakTier as SettlementTier,
        chargeBuildCost: CHARGE_BUILD_COST,
        stockpiles,
      });
      if (barLaidOutH !== canvas.clientHeight) {
        computeLayout(buildBar.root, 0, 0);
        barTopY = canvas.clientHeight - buildBar.root.rect.height - 8;
        computeLayout(buildBar.root, 8, barTopY);
        barLaidOutH = canvas.clientHeight;
        buildBarMirror?.update(buildBar.root);
      } else if (barChanged) {
        buildBarMirror?.update(buildBar.root);
      }
      renderTree(uiSurface, buildBar.root, CITADEL_THEME);

      const info = buildBar.hoverInfoFor(buildBarDispatcher?.hitTest(lastUiX, lastUiY) ?? null);
      if (buildBarInfoLabel.text !== info) buildBarInfoLabel.text = info;
      if (info !== "") {
        computeLayout(buildBarInfoLabel, 8, Math.max(8, barTopY - 16));
        renderTree(uiSurface, buildBarInfoLabel, CITADEL_THEME);
      }
    }

    occupancyBadges.update(currentBuildings, localPlayerId, tileToCanvasCss);
    for (const chip of occupancyBadges.activeChips) {
      computeLayout(chip.node, chip.x, chip.y);
      renderTree(uiSurface, chip.node, CITADEL_THEME);
    }

    if (minimap !== null) {
      const mx = canvas.clientWidth - MINIMAP_FACE - 8;
      minimap.setFrame({
        buildings: currentBuildings,
        villagers: currentVillagers,
        raiders: currentRaiders,
        transform: transformOf(camera, canvas.width, canvas.height),
      });
      computeLayout(minimap.node(), mx, 8);
      renderTree(uiSurface, minimap.node(), CITADEL_THEME);
    }

    if (settingsModal.isOpen()) {
      computeLayout(settingsModal.root, 0, 0);
      const sx = panelStart((canvas.clientWidth - settingsModal.root.rect.width) / 2, 8);
      const sy = panelStart((canvas.clientHeight - settingsModal.root.rect.height) / 2, 8);
      computeLayout(settingsModal.root, sx, sy);
      settingsMirror?.update(settingsModal.root);
      renderTree(uiSurface, settingsModal.root, CITADEL_THEME);
    }

    if (newGameModal !== undefined && newGameModal.isOpen()) {
      computeLayout(newGameModal.root, 0, 0);
      const nx = panelStart((canvas.clientWidth - newGameModal.root.rect.width) / 2, 8);
      const ny = panelStart((canvas.clientHeight - newGameModal.root.rect.height) / 2, 8);
      computeLayout(newGameModal.root, nx, ny);
      newGameMirror?.update(newGameModal.root);
      renderTree(uiSurface, newGameModal.root, CITADEL_THEME);
    }

    if (toasts.root.children.length > 0) {
      computeLayout(toasts.root, 0, 0);
      const cx = panelStart((canvas.clientWidth - toasts.root.rect.width) / 2, 8);
      computeLayout(toasts.root, cx, panelStart(siegeHudBottom + 8));
      renderTree(uiSurface, toasts.root, CITADEL_THEME);
    }

    uiSurface.end();
  }

  const wash = renderToggles.wash ? computeWash(season, dayFraction) : undefined;
  const weatherField = renderToggles.weather ? weather.field : undefined;

  if (renderToggles.clouds) {
    renderer.setCloudOptions(cloudOptionsFor(season, day, dayFraction, timeSec));
  }

  frameProfile.timers.time("render.endFrame", () => renderer.endFrame(wash, particles, weatherField));

  toasts.tick(nowMs);

  debugOverlay?.update({
    tick,
    alpha: interpPhase,
    entityCount: currentBuildings.length + currentVillagers.length + currentRaiders.length,
  });
  frameProfile.endFrame({ drawGroups: renderer.lastDrawStats?.groups, uiQuads: renderer.lastUiFlush?.quads });

  requestAnimationFrame(loop);
}
