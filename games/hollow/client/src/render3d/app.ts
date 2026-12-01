import {
  createDevice3d,
  SceneRenderer3D,
  OrbitCamera,
  packInstances,
  transformPoint,
  materialIndexMap,
  multiply,
  translation,
  scaling,
  rayFromScreen,
  pickNearest,
  type Mat4,
  type Vec3,
  type Mesh,
  type MeshHandle,
  type DrawCall3d,
} from "@engine/core/render3d";
import { FrameProfile, Profiler, profileRequested, type ProfileReport } from "@engine/core";
import { benchRequested } from "../bench";
import { effectiveDpr } from "@engine/core/render";
import type { WorkerOutbound } from "../worker/sim-worker";
import { HOLLOW_PAL } from "../render/hollow-palette";
import { GRID_SIZE } from "@hollow/sim-core/world";
import type { HollowSnapshot } from "@hollow/sim-core/sim-bootstrap";
import { SnapshotBuffer } from "./interp";
import { groundHeightAt } from "./terrain";
import { householdLayout, householdMemberCounts, MAX_HOME_FOOTPRINT } from "./household-layout";
import { HomeRegistry, HOME_MARGIN } from "./home-placement";
import { baseNodeMeshFor, fullnessScale, resourceNodeFullness } from "./node-mesh";
import { buildCorpseMesh, corpseTint } from "./corpse-mesh";
import { sicklyTint } from "./disease-tint";
import { dayNightFromPhase, simDayPhaseWash } from "./day-night";
import { wireOrbitCameraInput, type CameraInputHandle } from "./camera-input";
import { WORLD_MATERIAL_KEYS, buildWorldMaterialList, toFloatRgb, WHITE_TINT } from "./materials";
import {
  buildHumanoid,
  buildAgentMaterialList,
  AGENT_MATERIAL_KEYS,
  CLOTH_KEY,
  stageScale,
  humanoidTint,
  variantKey,
  VariantCache,
  HEAD_TOP_LOCAL,
  type PoseKey,
} from "./humanoid";
import { AgentFacingTracker, AgentGaitTracker, poseForAgent, walkBob, agentModelMatrix } from "./agent-anim";
import { selectedTint } from "./selection";
import { separatedAgentPositions } from "./agent-collision";
import { cachedInstanceAABB } from "./agent-bounds";
import { StaticMeshes } from "./static-draws";

export interface HollowAppOptions {
  readonly ticksPerDay: number;
  readonly seed?: number;
  onAgentClicked?(agentId: number | null): void;
  onFollowCancelled?(): void;
  onRendererUnavailable?(message: string): void;
  onSceneReady?(camera: OrbitCamera, profile: FrameProfile): void;
}

export interface AgentRenderState {
  readonly headWorld: Vec3;
  readonly model: Mat4;
  readonly bounds: { readonly min: Vec3; readonly max: Vec3 };
}

export interface HollowApp {
  dispose(): void;
  getAgentRenderState(): ReadonlyMap<number, AgentRenderState> | null;
  getViewProj(): Mat4 | null;
  setSelectedAgent(agentId: number | null): void;
  setFollow(agentId: number | null): void;
  getFollowedAgentId(): number | null;
  getRenderReport(): ProfileReport | null;
  getDpr(): number;
}

interface Instance {
  readonly model: Mat4;
  readonly tint: readonly [number, number, number, number];
}

const FOLLOW_EYE_HEIGHT = 1;

export function startHollowApp(canvas: HTMLCanvasElement, worker: Worker, opts: HollowAppOptions): HollowApp {
  const snapshotBuffer = new SnapshotBuffer();
  let disposed = false;
  let cameraInput: CameraInputHandle | null = null;
  let rafHandle: number | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let resizeListener: (() => void) | null = null;
  // The GL context, kept so `dispose()` can release it. A desktop window that
  // is closed and reopened mounts a fresh app each time, and browsers cap live
  // WebGL contexts (Chrome at 16), so an app that only stops drawing leaks one
  // per reopen until the oldest is force-lost.
  let device: Awaited<ReturnType<typeof createDevice3d>> | null = null;
  let frameProfile = new FrameProfile({ game: "hollow", enabled: false });
  let lastAgentRenderState: Map<number, AgentRenderState> | null = null;
  let lastViewProj: Mat4 | null = null;
  let currentDpr = effectiveDpr();
  const facingTracker = new AgentFacingTracker();
  const gaitTracker = new AgentGaitTracker();

  let profiler = new Profiler({ enabled: true });
  let renderReport: ProfileReport | null = null;
  let frameCounter = 0;
  const REPORT_EVERY_FRAMES = 30;

  let selectedAgentId: number | null = null;
  let followAgentId: number | null = null;

  const onMessage = (event: MessageEvent<WorkerOutbound>): void => {
    const readStart = performance.now();
    const msg = event.data;
    const readEnd = performance.now();
    if (msg.type === "snapshot") {
      snapshotBuffer.ingest(msg.snapshot, readEnd);
      const timers = frameProfile.timers;
      timers.add("snapshot.read", readEnd - readStart);
      timers.add("snapshot.apply", performance.now() - readEnd);
      if (msg.postMs !== undefined) timers.add("snapshot.post", msg.postMs);
    }
  };
  worker.addEventListener("message", onMessage);

  void bootRenderer();

  async function bootRenderer(): Promise<void> {
    let device3d: Awaited<ReturnType<typeof createDevice3d>>;
    try {
      device3d = createDevice3d(canvas);
    } catch {
      opts.onRendererUnavailable?.(
        "3D rendering could not start — WebGL2 is unavailable in this browser. This is " +
          "usually caused by disabled hardware acceleration or running inside a VM/sandbox " +
          "without a GPU adapter, rather than a missing browser feature (WebGL2 has shipped " +
          "everywhere since 2017). Try enabling hardware acceleration in your browser's " +
          "settings, or open this in a different browser/machine. The simulation and " +
          "chronicle keep running.",
      );
      return;
    }
    if (disposed) {
      device3d.glContext.dispose();
      return;
    }
    device = device3d;

    const renderer = new SceneRenderer3D(device3d, {
      clearColor: [...toFloatRgb(HOLLOW_PAL.navy), 1] as [number, number, number, number],
    });
    frameProfile = new FrameProfile({
      game: "hollow",
      enabled: profileRequested() || benchRequested(),
      canvas,
      build: import.meta.env.MODE,
      seed: opts.seed ?? null,
      overlayParent: document.body,
      overlayCorner: "bottom-left",
      recordFrameTimer: false,
    });
    if (frameProfile.enabled) profiler = frameProfile.timers;

    const combinedMaterialKeys = [...WORLD_MATERIAL_KEYS, ...AGENT_MATERIAL_KEYS];
    const combinedMaterialIndexOf = materialIndexMap(combinedMaterialKeys);
    renderer.setMaterials([...buildWorldMaterialList(), ...buildAgentMaterialList()]);

    const staticMeshes = new StaticMeshes<MeshHandle>(
      (mesh) => renderer.uploadMesh(mesh, combinedMaterialIndexOf),
      (handle) => renderer.releaseMesh(handle),
      profiler,
    );
    const foodNodeMesh = renderer.uploadMesh(baseNodeMeshFor("food"), combinedMaterialIndexOf);
    const materialNodeMesh = renderer.uploadMesh(baseNodeMeshFor("material"), combinedMaterialIndexOf);
    const corpseMesh = renderer.uploadMesh(buildCorpseMesh(), combinedMaterialIndexOf);

    const HOME_SEARCH_MAX_RINGS =
      Math.ceil((Math.SQRT2 * GRID_SIZE) / Math.max(MAX_HOME_FOOTPRINT.w, MAX_HOME_FOOTPRINT.d)) + 2;
    const homeRegistry = new HomeRegistry(MAX_HOME_FOOTPRINT, HOME_MARGIN, { maxRings: HOME_SEARCH_MAX_RINGS });

    const agentVariants = new VariantCache<{ readonly mesh: Mesh; readonly handle: MeshHandle }>();
    function agentVariantFor(skinKey: string, hairKey: string, pose: PoseKey): { mesh: Mesh; handle: MeshHandle } {
      return agentVariants.getOrBuild(variantKey(skinKey, hairKey, pose), () => {
        const mesh = buildHumanoid({ skinKey, hairKey, clothKey: CLOTH_KEY, pose });
        return { mesh, handle: renderer.uploadMesh(mesh, combinedMaterialIndexOf) };
      });
    }

    const camera = new OrbitCamera({
      target: [GRID_SIZE / 2, GRID_SIZE / 2, 1],
      distance: GRID_SIZE * 0.85,
      yaw: Math.PI / 4,
      pitch: Math.PI / 4,
      fovy: Math.PI / 3.2,
      near: 0.1,
      far: GRID_SIZE * 6,
      minPitch: 0.05,
      maxPitch: Math.PI / 2 - 0.05,
      minDistance: 4,
      maxDistance: GRID_SIZE * 3,
      targetBounds: { minX: 0, maxX: GRID_SIZE, minY: 0, maxY: GRID_SIZE },
    });
    cameraInput = wireOrbitCameraInput(canvas, camera, {
      onClick(sx, sy) {
        let pickedId: number | null = null;
        if (lastViewProj && lastAgentRenderState) {
          const rect = canvas.getBoundingClientRect();
          const ray = rayFromScreen(sx, sy, rect.width, rect.height, lastViewProj);
          const items = [...lastAgentRenderState.entries()].map(([id, state]) => ({
            bounds: state.bounds,
            value: id,
          }));
          pickedId = pickNearest(ray, items);
        }
        selectedAgentId = pickedId;
        opts.onAgentClicked?.(pickedId);
      },
      onPan() {
        if (followAgentId !== null) {
          followAgentId = null;
          opts.onFollowCancelled?.();
        }
      },
    });

    function resize(): void {
      currentDpr = effectiveDpr();
      const width = Math.max(1, Math.round(canvas.clientWidth * currentDpr));
      const height = Math.max(1, Math.round(canvas.clientHeight * currentDpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        renderer.resizeDevicePixels(width, height);
      }
    }
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => resize());
      resizeObserver.observe(canvas);
    } else {
      resizeListener = resize;
      window.addEventListener("resize", resizeListener);
    }
    resize();

    let staticSnapshot: HollowSnapshot | null = null;
    function frame(nowMs: number): void {
      if (disposed) return;
      frameProfile.beginFrame();
      const frameStart = performance.now();
      resize();

      const latest = snapshotBuffer.getLatest();
      if (latest) {
        const draws: DrawCall3d[] = [];

        if (latest !== staticSnapshot) {
          staticSnapshot = latest;
          const homePositions = homeRegistry.positionsFor(householdLayout(latest));
          staticMeshes.update(latest, homePositions, householdMemberCounts(latest));
        }
        const fixedDraw = staticMeshes.fixedDraw;
        if (fixedDraw) draws.push(fixedDraw);
        const changingDraw = staticMeshes.changingDraw;
        if (changingDraw) draws.push(changingDraw);
        profiler.add("draw.static", draws.length);

        const corpseInstances: Instance[] = (latest.corpses ?? []).map((corpse) => {
          const z = groundHeightAt(corpse.gx, corpse.gy);
          const model = translation([corpse.gx + 0.5, corpse.gy + 0.5, z]);
          return { model, tint: corpseTint(corpse.rotting) };
        });
        if (corpseInstances.length > 0) {
          draws.push({
            mesh: corpseMesh,
            instances: packInstances(corpseInstances),
            instanceCount: corpseInstances.length,
          });
        }

        const foodInstances: Instance[] = [];
        const materialInstances: Instance[] = [];
        for (const node of latest.resourceNodes) {
          const s = fullnessScale(resourceNodeFullness(node.stock, node.maxStock));
          const z = groundHeightAt(node.gx, node.gy);
          const model = multiply(translation([node.gx + 0.5, node.gy + 0.5, z]), scaling([s, s, s]));
          const inst: Instance = { model, tint: WHITE_TINT };
          if (node.kind === "food") foodInstances.push(inst);
          else materialInstances.push(inst);
        }
        if (foodInstances.length > 0) {
          draws.push({
            mesh: foodNodeMesh,
            instances: packInstances(foodInstances),
            instanceCount: foodInstances.length,
          });
        }
        if (materialInstances.length > 0) {
          draws.push({
            mesh: materialNodeMesh,
            instances: packInstances(materialInstances),
            instanceCount: materialInstances.length,
          });
        }

        const agentPositions = profiler.time("interp", () => snapshotBuffer.interpolatedAgentPositions(nowMs));

        const renderPositions = profiler.time("collision", () => separatedAgentPositions(agentPositions));

        if (followAgentId !== null) {
          const followPos = renderPositions.get(followAgentId);
          if (followPos) {
            const z = groundHeightAt(Math.round(followPos.x), Math.round(followPos.y));
            camera.target = [followPos.x, followPos.y, z + FOLLOW_EYE_HEIGHT];
          } else {
            followAgentId = null;
            opts.onFollowCancelled?.();
          }
        }

        const agentRenderState = new Map<number, AgentRenderState>();
        const byAgentVariant = new Map<MeshHandle, Instance[]>();
        const aliveAgentIds = new Set<number>();

        gaitTracker.beginFrame(nowMs);
        for (const agent of latest.agents) {
          const pos = renderPositions.get(agent.id);
          if (!pos) continue;
          aliveAgentIds.add(agent.id);

          const { facing, moving } = facingTracker.update(agent.id, pos);
          const gaitPhase = gaitTracker.update(agent.id, pos);
          const pose = poseForAgent(agent.action, moving, gaitPhase);
          const variant = agentVariantFor(agent.appearance.skinTone, agent.appearance.hairTone, pose);

          const groundZ = groundHeightAt(Math.round(pos.x), Math.round(pos.y));
          const bob = moving || agent.action === "walk" ? walkBob(gaitPhase) : 0;
          const model = agentModelMatrix({
            pos,
            groundZ,
            facing,
            heightGene: agent.appearance.height,
            buildGene: agent.appearance.build,
            stageScale: stageScale(agent.stage),
            bobOffset: bob,
          });

          const baseTint = humanoidTint(agent.id);
          const healthTint = agent.diseased ? sicklyTint(baseTint) : baseTint;
          const tint = agent.id === selectedAgentId ? selectedTint(healthTint) : healthTint;
          const inst: Instance = { model, tint };
          const list = byAgentVariant.get(variant.handle);
          if (list) list.push(inst);
          else byAgentVariant.set(variant.handle, [inst]);

          agentRenderState.set(agent.id, {
            headWorld: transformPoint(model, HEAD_TOP_LOCAL),
            model,
            bounds: cachedInstanceAABB(variant.mesh, model),
          });
        }
        facingTracker.prune(aliveAgentIds);
        gaitTracker.prune(aliveAgentIds);
        for (const [handle, list] of byAgentVariant) {
          draws.push({ mesh: handle, instances: packInstances(list), instanceCount: list.length });
        }
        lastAgentRenderState = agentRenderState;

        const tickEstimate = snapshotBuffer.interpolatedTick(nowMs);
        const dayNight = dayNightFromPhase(simDayPhaseWash(tickEstimate, opts.ticksPerDay));
        const aspect = canvas.width / Math.max(1, canvas.height);
        const viewProj = multiply(camera.projMatrix(aspect), camera.viewMatrix());
        lastViewProj = viewProj;

        renderer.render({
          viewProj,
          sunDir: dayNight.sunDir,
          dayNight: dayNight.dayNight,
          ambient: dayNight.ambient,
          time: nowMs / 1000,
          draws,
        });
      }

      profiler.add("frame", performance.now() - frameStart);
      frameCounter += 1;
      if (frameCounter % REPORT_EVERY_FRAMES === 0) renderReport = profiler.report();
      frameProfile.endFrame();

      rafHandle = requestAnimationFrame(frame);
    }
    rafHandle = requestAnimationFrame(frame);
    frameProfile.start();
    opts.onSceneReady?.(camera, frameProfile);
  }

  return {
    dispose(): void {
      if (disposed) return;
      disposed = true;
      worker.removeEventListener("message", onMessage);
      cameraInput?.dispose();
      if (rafHandle !== null) cancelAnimationFrame(rafHandle);
      frameProfile.dispose();
      resizeObserver?.disconnect();
      if (resizeListener) window.removeEventListener("resize", resizeListener);
      device?.glContext.dispose();
      device = null;
    },
    getAgentRenderState(): ReadonlyMap<number, AgentRenderState> | null {
      return lastAgentRenderState;
    },
    getViewProj(): Mat4 | null {
      return lastViewProj;
    },
    setSelectedAgent(agentId: number | null): void {
      selectedAgentId = agentId;
    },
    setFollow(agentId: number | null): void {
      followAgentId = agentId;
    },
    getFollowedAgentId(): number | null {
      return followAgentId;
    },
    getRenderReport(): ProfileReport | null {
      return renderReport;
    },
    getDpr(): number {
      return currentDpr;
    },
  };
}
