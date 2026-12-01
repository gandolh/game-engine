import vertSrc from "./shaders/tint.vert.glsl?raw";
import fragSrc from "./shaders/tint.frag.glsl?raw";
import { compileProgram, uniformLocations, createVao } from "./program";
import { rgbOf } from "../palette";

const UNIFORM_NAMES = ["u_color", "u_alpha"] as const;

export class TintPass {
  private readonly gl: WebGL2RenderingContext;
  private readonly program: WebGLProgram;
  private readonly uniforms: Record<(typeof UNIFORM_NAMES)[number], WebGLUniformLocation | null>;
  private readonly vao: WebGLVertexArrayObject;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.program = compileProgram(gl, vertSrc, fragSrc, "tint");
    this.uniforms = uniformLocations(gl, this.program, UNIFORM_NAMES);
    this.vao = createVao(gl, () => {});
  }

  /**
   * Draws the full-screen colour wash. `color` is an EDG hex string resolved through
   * `rgbOf` (never a literal in the shader — the palette rule reaches the GPU through
   * this call, exactly like the WebGPU original); `alpha` in `[0,1]`.
   *
   * Sets its own blend function (`ONE, ONE_MINUS_SRC_ALPHA`, matching the WGSL
   * pipeline's premultiplied source-over blend state) and enables `gl.BLEND`, so
   * callers do not need to pre-configure blend state for this pass — but a pass
   * drawn immediately afterward that needs different blending (there is none after
   * this one; it draws last) must set its own state, per this backend's per-pass
   * convention.
   *
   * Callers should skip calling `draw` entirely when `alpha <= 0` (mirrors the
   * `wash.alpha > 0.001` gate the renderer applies before invoking this pass) —
   * this method does not gate on alpha itself so a caller can still force a draw
   * (e.g. for a test) at `alpha === 0`.
   */
  draw(color: string, alpha: number): void {
    const gl = this.gl;
    const [r255, g255, b255] = rgbOf(color);

    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.uniform3f(this.uniforms.u_color, (r255 ?? 0) / 255, (g255 ?? 0) / 255, (b255 ?? 0) / 255);
    gl.uniform1f(this.uniforms.u_alpha, alpha);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindVertexArray(null);
  }
}
