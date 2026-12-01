import type { Vec3, Mesh } from "../types";
import type { Mat4 } from "../mat4";
import type { GlDevice3d } from "./device3d";
import { PipelineCache, type Pipeline3d, type ShaderSource } from "./pipeline-cache";
import { createVao, setupAttrib } from "../../render/webgl2/program";
import { createArrayBuffer, createElementArrayBuffer, createUniformBuffer } from "./gl-buffers";
import { FLOATS_PER_INSTANCE, FLOATS_PER_MATERIAL, packMaterials, packMesh, type Material } from "../buffers";
import {
  boundingSphereOf,
  cullInstances,
  extractFrustumPlanes,
  FRUSTUM_PLANE_FLOATS,
  type BoundingSphere,
} from "../cull";
import vertSrcRaw from "./shaders/scene3d.vert.glsl?raw";
import fragSrcRaw from "./shaders/scene3d.frag.glsl?raw";

/**
 * Compile-time bound on the materials table — the WebGL2 replacement for the
 * WGSL original's unbounded `storage` buffer (WebGL2 has no storage buffers;
 * see this file's header). 256 entries * `FLOATS_PER_MATERIAL` (4) floats * 4
 * bytes/float = 4096 bytes, comfortably under WebGL2's guaranteed-minimum 16
 * KB `MAX_UNIFORM_BLOCK_SIZE` — Hollow's combined world + agent (skin/hair/
 * cloth) material table (`WORLD_MATERIAL_KEYS.length + AGENT_MATERIAL_KEYS.length`)
 * is nowhere near this size today. `setMaterials` THROWS rather than silently
 * truncates if a future table ever needs to exceed it (see its doc comment) —
 * the documented fallback at that point is an `RGBA32F` lookup texture +
 * `texelFetch`, not a bigger UBO (WebGL2's floor is only guaranteed to
 * 1,024 vec4s; a lookup texture has no such ceiling).
 */
export const MAX_MATERIALS = 256;

const FRAME_UBO_BINDING = 0;
const MATERIALS_UBO_BINDING = 1;

const GL_INVALID_INDEX = 0xffffffff;

const FRAME_UNIFORM_FLOATS = 24;

function injectMaxMaterials(src: string): string {
  const lines = src.split("\n");
  lines.splice(1, 0, `#define MAX_MATERIALS ${MAX_MATERIALS}`);
  return lines.join("\n");
}

const VERT_SRC = injectMaxMaterials(vertSrcRaw);
const FRAG_SRC = injectMaxMaterials(fragSrcRaw);

const SHADER_SOURCE: ShaderSource = {
  vert: VERT_SRC,
  frag: FRAG_SRC,
  uniformNames: [],
};

/** An opaque GPU handle for one uploaded mesh (returned by
 *  `SceneRenderer3D.uploadMesh`). Treat as opaque — the only public fields are
 *  `indexCount` (useful for debugging/HUD text) and `released`; the VAO/vertex/index buffers
 *  backing it are only ever touched by `SceneRenderer3D` itself, which frees them in `releaseMesh`. */
export class MeshHandle {
  readonly indexCount: number;
  /** @internal */
  readonly vao: WebGLVertexArrayObject;
  /** @internal */
  readonly vertexBuffer: WebGLBuffer;
  /** @internal */
  readonly indexBuffer: WebGLBuffer;
  /** @internal The mesh's bounding sphere in its own space, computed once at upload (frustum culling). */
  readonly bounds: BoundingSphere;
  private releasedFlag = false;

  constructor(
    vao: WebGLVertexArrayObject,
    vertexBuffer: WebGLBuffer,
    indexBuffer: WebGLBuffer,
    indexCount: number,
    bounds: BoundingSphere,
  ) {
    this.bounds = bounds;
    this.vao = vao;
    this.vertexBuffer = vertexBuffer;
    this.indexBuffer = indexBuffer;
    this.indexCount = indexCount;
  }

  /** Whether `SceneRenderer3D.releaseMesh` has freed this handle. A released handle cannot be drawn. */
  get released(): boolean {
    return this.releasedFlag;
  }

  /** @internal Called once, by `SceneRenderer3D.releaseMesh`. */
  markReleased(): void {
    this.releasedFlag = true;
  }
}

/** One instanced draw call: a mesh + a packed instance buffer (see
 *  `packInstance`/`packInstances` in `../buffers.ts` — the caller builds this
 *  Float32Array with those pure functions before calling `render`). */
export interface DrawCall3d {
  readonly mesh: MeshHandle;
  readonly instances: Float32Array;
  readonly instanceCount: number;
}

/** Everything needed to render one frame. */
export interface Frame3d {
  readonly viewProj: Mat4;
  readonly sunDir: Vec3;
  /** 0 = full night, 1 = full day. */
  readonly dayNight: number;
  readonly ambient: number;
  /** Render/wall clock seconds (e.g. `performance.now() / 1000`) — NEVER a
   *  sim tick. Currently unused by the shipped shader beyond being threaded
   *  through the uniform, reserved for future time-based effects (foliage
   *  sway, water ripple). */
  readonly time: number;
  readonly draws: readonly DrawCall3d[];
}

export interface SceneRendererOptions {
  /** rgba clear color, straight floats (the engine ships no palette — the
   *  caller resolves its own palette role to floats before passing this in).
   *  Defaults to transparent black. */
  readonly clearColor?: readonly [number, number, number, number];
}

/**
 * Owns the GL program, material table, per-mesh VAO/vertex/index buffers, and
 * per-frame uniform for the 3D scene. One instance per canvas/`GlDevice3d`.
 */
export class SceneRenderer3D {
  private readonly gl: WebGL2RenderingContext;
  private readonly device3d: GlDevice3d;
  private readonly pipeline: Pipeline3d;
  private readonly clearColor: readonly [number, number, number, number];
  private readonly frameScratch = new Float32Array(FRAME_UNIFORM_FLOATS);
  private readonly frameBuffer: WebGLBuffer;
  private readonly materialsBuffer: WebGLBuffer;

  private materialsSet = false;

  /**
   * Draw calls and instances submitted by the last `render()` (corpus brief 05: the shared profile reads
   * them). Plain counters, kept every frame: two additions per draw.
   */
  readonly lastDrawStats = { drawCalls: 0, instances: 0 };
  private readonly frustumPlanes = new Float32Array(FRUSTUM_PLANE_FLOATS);
  /** Reused by every draw of a frame: the instance rows that survive culling (grown, never shrunk). */
  private cullScratch = new Float32Array(FLOATS_PER_INSTANCE * 256);
  private readonly instanceBuffers = new Map<MeshHandle, { buffer: WebGLBuffer; capacityBytes: number }>();

  constructor(device3d: GlDevice3d, options: SceneRendererOptions = {}) {
    this.device3d = device3d;
    this.gl = device3d.gl;
    this.clearColor = options.clearColor ?? [0, 0, 0, 0];

    const neededMaterialsBytes = MAX_MATERIALS * FLOATS_PER_MATERIAL * 4;
    if (device3d.maxUniformBlockSize < neededMaterialsBytes) {
      // WebGL2 guarantees MAX_UNIFORM_BLOCK_SIZE >= 16384, so this should be
      // unreachable in practice — but asserting it at construction (rather
      // than trusting the spec floor) turns a hypothetical driver quirk into
      // a loud startup error instead of a corrupted material table.
      throw new Error(
        `render3d: MAX_MATERIALS (${MAX_MATERIALS}) needs a ${neededMaterialsBytes}-byte uniform ` +
          `block, but this device's MAX_UNIFORM_BLOCK_SIZE is only ` +
          `${device3d.maxUniformBlockSize} bytes (WebGL2 guarantees >= 16384). Lower ` +
          `MAX_MATERIALS in renderer3d.ts.`,
      );
    }

    const gl = this.gl;
    const cache = new PipelineCache(gl);
    this.pipeline = cache.getOrCreate(SHADER_SOURCE);

    gl.frontFace(gl.CCW);
    gl.cullFace(gl.BACK);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);

    this._bindUniformBlock("Frame", FRAME_UBO_BINDING);
    this._bindUniformBlock("Materials", MATERIALS_UBO_BINDING);

    this.frameBuffer = createUniformBuffer(gl, FRAME_UNIFORM_FLOATS * 4, gl.DYNAMIC_DRAW);
    this.materialsBuffer = createUniformBuffer(gl, neededMaterialsBytes, gl.DYNAMIC_DRAW);

    gl.bindBufferBase(gl.UNIFORM_BUFFER, FRAME_UBO_BINDING, this.frameBuffer);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, MATERIALS_UBO_BINDING, this.materialsBuffer);
  }

  private _bindUniformBlock(blockName: string, bindingPoint: number): void {
    const gl = this.gl;
    const index = gl.getUniformBlockIndex(this.pipeline.program, blockName);
    if (index === GL_INVALID_INDEX) {
      throw new Error(`render3d: uniform block "${blockName}" not found in the scene3d program`);
    }
    gl.uniformBlockBinding(this.pipeline.program, index, bindingPoint);
  }

  /** Upload the material table. The caller is responsible for keeping the
   *  ORDER of `materials` in sync with whatever `materialIndexOf` resolver
   *  (see `../buffers.ts#materialIndexMap`) it used to build meshes with
   *  `uploadMesh` — index `i` here == material index `i` in the shader.
   *
   *  Throws if `materials.length` exceeds `MAX_MATERIALS`: the WebGL2
   *  materials table is a FIXED-size uniform block, not an unbounded storage
   *  buffer, so an overflow can't be serviced at all — silently truncating
   *  would render whatever overflowed at entry 0's material (reads as a
   *  genetics bug in Hollow, not a renderer bug), which is a much harder bug
   *  to spot than a thrown error here. */
  setMaterials(materials: readonly Material[]): void {
    if (materials.length > MAX_MATERIALS) {
      throw new Error(
        `render3d: setMaterials received ${materials.length} materials, exceeding ` +
          `MAX_MATERIALS (${MAX_MATERIALS}). The WebGL2 materials table is a fixed-size ` +
          `uniform block, not an unbounded storage buffer — either shrink the material ` +
          `table or raise MAX_MATERIALS in renderer3d.ts (checked against ` +
          `maxUniformBlockSize at construction).`,
      );
    }
    const gl = this.gl;
    const packed = packMaterials(materials);
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.materialsBuffer);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, packed);
    gl.bindBuffer(gl.UNIFORM_BUFFER, null);
    this.materialsSet = true;
  }

  /** Pack (via `packMesh`) and upload a mesh's vertex/index buffers, plus a
   *  VAO binding them. Vertex attributes (loc 0/1) are configured once here;
   *  instance attributes (loc 2-6) are (re)configured per-draw in `render`,
   *  since the instance buffer backing a given mesh can be recreated later as
   *  `_instanceBufferFor` grows its capacity — reconfiguring per-draw means a
   *  capacity-driven buffer swap can never leave a stale attribute binding. */
  uploadMesh(mesh: Mesh, materialIndexOf: (key: string) => number): MeshHandle {
    const gl = this.gl;
    const packed = packMesh(mesh, materialIndexOf);

    const vertexBuffer = createArrayBuffer(gl, packed.vertices);
    const indexBuffer = createElementArrayBuffer(gl, packed.indices);

    const vao = createVao(gl, () => {
      gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
      for (const spec of this.pipeline.vertexAttribs) setupAttrib(gl, spec);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    });

    return new MeshHandle(vao, vertexBuffer, indexBuffer, packed.indexCount, boundingSphereOf(mesh));
  }

  /**
   * Free what `uploadMesh` created for `handle` (its VAO, vertex and index buffers) and the instance buffer
   * `render` keeps for it, and mark it released (corpus brief 31). Drawing a released handle throws.
   * Releasing one twice does nothing. With the device lost, the GL objects went with the context, so this
   * only forgets the handle. To replace a mesh, upload the new one first, then release the old.
   */
  releaseMesh(handle: MeshHandle): void {
    if (handle.released) return;
    handle.markReleased();
    const instance = this.instanceBuffers.get(handle);
    this.instanceBuffers.delete(handle);
    if (this.device3d.lost) return;
    const gl = this.gl;
    gl.deleteVertexArray(handle.vao);
    gl.deleteBuffer(handle.vertexBuffer);
    gl.deleteBuffer(handle.indexBuffer);
    if (instance !== undefined) gl.deleteBuffer(instance.buffer);
  }

  /**
   * Update the GL viewport to match the current canvas size. Call whenever
   * the canvas resizes. Unlike the WebGPU sibling, no depth-texture
   * recreation is needed here: WebGL2's default framebuffer's depth buffer
   * is resized by the browser automatically whenever `canvas.width`/
   * `height` change (it was allocated with `{ depth: true }` — see
   * `device3d.ts`).
   *
   * Takes **DEVICE pixels** — named `resizeDevicePixels` (sweep-06, was
   * `resize`) specifically because `../../render/webgl2/gl-context.ts`'s
   * `GlContext.resize(cssWidth, cssHeight)` takes **CSS pixels** and applies
   * the DPR clamp internally. Same method name, opposite unit contracts, on
   * two classes any caller could confuse — see
   * corpus/todos/2026-09-19-sweep-06-dpr-cap-duplicated-and-hollow-uncapped.md.
   * The caller (`app.ts`/`render3d-demo.ts`) is responsible for computing
   * device pixels via `effectiveDpr()` (`../../render/dpr.ts`) BEFORE calling
   * this — this method does not, and must not, apply the DPR clamp itself.
   */
  resizeDevicePixels(width: number, height: number): void {
    if (this.device3d.lost) return;
    this.gl.viewport(0, 0, Math.max(1, width), Math.max(1, height));
  }

  render(frame: Frame3d): void {
    if (this.device3d.lost) return;
    if (!this.materialsSet) {
      throw new Error("render3d: SceneRenderer3D.render called before setMaterials");
    }

    const gl = this.gl;
    this._writeFrameUniform(frame);

    gl.clearColor(this.clearColor[0], this.clearColor[1], this.clearColor[2], this.clearColor[3]);
    gl.clearDepth(1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.pipeline.program);

    extractFrustumPlanes(frame.viewProj, this.frustumPlanes);
    let drawCalls = 0;
    let instances = 0;
    for (const draw of frame.draws) {
      if (draw.mesh.released) throw new Error("render3d: SceneRenderer3D.render was given a released mesh");
      if (draw.instanceCount === 0) continue;
      const needed = draw.instanceCount * FLOATS_PER_INSTANCE;
      if (this.cullScratch.length < needed) this.cullScratch = new Float32Array(needed);
      const kept = cullInstances(
        draw.instances,
        draw.instanceCount,
        draw.mesh.bounds,
        this.frustumPlanes,
        this.cullScratch,
      );
      if (kept === 0) continue;
      const instanceBuffer = this._instanceBufferFor(draw.mesh, this.cullScratch, kept * FLOATS_PER_INSTANCE, needed);

      gl.bindVertexArray(draw.mesh.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
      for (const spec of this.pipeline.instanceAttribs) setupAttrib(gl, spec);

      gl.drawElementsInstanced(gl.TRIANGLES, draw.mesh.indexCount, gl.UNSIGNED_INT, 0, kept);
      drawCalls += 1;
      instances += kept;
    }
    this.lastDrawStats.drawCalls = drawCalls;
    this.lastDrawStats.instances = instances;

    gl.bindVertexArray(null);
  }

  private _writeFrameUniform(frame: Frame3d): void {
    const gl = this.gl;
    const s = this.frameScratch;
    s.set(frame.viewProj, 0);
    s[16] = frame.sunDir[0];
    s[17] = frame.sunDir[1];
    s[18] = frame.sunDir[2];
    s[20] = frame.dayNight;
    s[21] = frame.ambient;
    s[22] = frame.time;
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.frameBuffer);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, s);
    gl.bindBuffer(gl.UNIFORM_BUFFER, null);
  }

  private _instanceBufferFor(
    mesh: MeshHandle,
    data: Float32Array,
    floatCount: number,
    capacityFloats: number,
  ): WebGLBuffer {
    const gl = this.gl;
    const neededBytes = Math.max(capacityFloats * 4, FLOATS_PER_INSTANCE * 4);
    let entry = this.instanceBuffers.get(mesh);
    if (!entry || entry.capacityBytes < neededBytes) {
      if (entry) gl.deleteBuffer(entry.buffer);
      entry = { buffer: createArrayBuffer(gl, neededBytes, gl.DYNAMIC_DRAW), capacityBytes: neededBytes };
      this.instanceBuffers.set(mesh, entry);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, floatCount);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    return entry.buffer;
  }
}
