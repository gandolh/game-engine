import type { Mesh, Tri, Vec3, MaterialKey } from "./types";

export function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
export function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
export function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
export function normalize(a: Vec3): Vec3 {
  const m = Math.hypot(a[0], a[1], a[2]);
  return m === 0 ? [0, 0, 0] : [a[0] / m, a[1] / m, a[2] / m];
}

export function translate(m: Mesh, v: Vec3): Mesh {
  return { positions: m.positions.map((p) => add(p, v)), tris: m.tris };
}

export function scale(m: Mesh, s: Vec3 | number): Mesh {
  const sv: Vec3 = typeof s === "number" ? [s, s, s] : s;
  return { positions: m.positions.map((p) => [p[0] * sv[0], p[1] * sv[1], p[2] * sv[2]] as Vec3), tris: m.tris };
}

export function rotateZ(m: Mesh, rad: number): Mesh {
  const c = Math.cos(rad),
    s = Math.sin(rad);
  return {
    positions: m.positions.map((p) => [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]] as Vec3),
    tris: m.tris,
  };
}

export function rotateX(m: Mesh, rad: number): Mesh {
  const c = Math.cos(rad),
    s = Math.sin(rad);
  return {
    positions: m.positions.map((p) => [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c] as Vec3),
    tris: m.tris,
  };
}

export function rotateY(m: Mesh, rad: number): Mesh {
  const c = Math.cos(rad),
    s = Math.sin(rad);
  return {
    positions: m.positions.map((p) => [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c] as Vec3),
    tris: m.tris,
  };
}

export function merge(...meshes: readonly Mesh[]): Mesh {
  const positions: Vec3[] = [];
  const tris: Tri[] = [];
  for (const mesh of meshes) {
    const base = positions.length;
    for (const p of mesh.positions) positions.push(p);
    for (const t of mesh.tris) tris.push({ a: t.a + base, b: t.b + base, c: t.c + base, material: t.material });
  }
  return { positions, tris };
}

export function quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, material: MaterialKey): Mesh {
  return {
    positions: [a, b, c, d],
    tris: [
      { a: 0, b: 1, c: 2, material },
      { a: 0, b: 2, c: 3, material },
    ],
  };
}

export function box(size: Vec3, material: MaterialKey): Mesh {
  const [w, d, h] = size;
  const p: Vec3[] = [
    [0, 0, 0],
    [w, 0, 0],
    [w, d, 0],
    [0, d, 0],
    [0, 0, h],
    [w, 0, h],
    [w, d, h],
    [0, d, h],
  ];
  const f = (a: number, b: number, c: number, dd: number): Tri[] => [
    { a, b, c, material },
    { a, b: c, c: dd, material },
  ];
  const tris: Tri[] = [
    ...f(4, 5, 6, 7),
    ...f(0, 3, 2, 1),
    ...f(1, 2, 6, 5),
    ...f(0, 4, 7, 3),
    ...f(3, 7, 6, 2),
    ...f(0, 1, 5, 4),
  ];
  return { positions: p, tris };
}

function ring(r: number, z: number, segs: number): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    out.push([Math.cos(a) * r, Math.sin(a) * r, z]);
  }
  return out;
}

export function cylinder(radius: number, height: number, segs: number, material: MaterialKey): Mesh {
  const bot = ring(radius, 0, segs);
  const top = ring(radius, height, segs);
  const positions: Vec3[] = [...bot, ...top];
  const cTop = positions.push([0, 0, height]) - 1;
  const cBot = positions.push([0, 0, 0]) - 1;
  const tris: Tri[] = [];
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    const b0 = i,
      b1 = j,
      t0 = segs + i,
      t1 = segs + j;
    tris.push({ a: b0, b: b1, c: t1, material });
    tris.push({ a: b0, b: t1, c: t0, material });
    tris.push({ a: cTop, b: t0, c: t1, material });
    tris.push({ a: cBot, b: b1, c: b0, material });
  }
  return { positions, tris };
}

export function cone(radius: number, height: number, segs: number, material: MaterialKey): Mesh {
  const bot = ring(radius, 0, segs);
  const positions: Vec3[] = [...bot];
  const apex = positions.push([0, 0, height]) - 1;
  const cBot = positions.push([0, 0, 0]) - 1;
  const tris: Tri[] = [];
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    tris.push({ a: i, b: j, c: apex, material });
    tris.push({ a: cBot, b: j, c: i, material });
  }
  return { positions, tris };
}

export function pyramid(base: readonly [number, number], h: number, material: MaterialKey): Mesh {
  const [w, d] = base;
  const positions: Vec3[] = [
    [0, 0, 0],
    [w, 0, 0],
    [w, d, 0],
    [0, d, 0],
    [w / 2, d / 2, h],
  ];
  const tris: Tri[] = [
    { a: 1, b: 2, c: 4, material },
    { a: 3, b: 0, c: 4, material },
    { a: 2, b: 3, c: 4, material },
    { a: 0, b: 1, c: 4, material },
    { a: 0, b: 3, c: 2, material },
    { a: 0, b: 2, c: 1, material },
  ];
  return { positions, tris };
}

export function gable(size: Vec3, ridge: "x" | "y", material: MaterialKey): Mesh {
  const [w, d, h] = size;
  if (ridge === "x") {
    const ym = d / 2;
    const positions: Vec3[] = [
      [0, 0, 0],
      [w, 0, 0],
      [w, d, 0],
      [0, d, 0],
      [0, ym, h],
      [w, ym, h],
    ];
    const tris: Tri[] = [
      { a: 3, b: 4, c: 5, material },
      { a: 3, b: 5, c: 2, material },
      { a: 1, b: 5, c: 4, material },
      { a: 1, b: 4, c: 0, material },
      { a: 1, b: 2, c: 5, material },
      { a: 0, b: 4, c: 3, material },
      { a: 0, b: 3, c: 2, material },
      { a: 0, b: 2, c: 1, material },
    ];
    return { positions, tris };
  }
  const xm = w / 2;
  const positions: Vec3[] = [
    [0, 0, 0],
    [w, 0, 0],
    [w, d, 0],
    [0, d, 0],
    [xm, 0, h],
    [xm, d, h],
  ];
  const tris: Tri[] = [
    { a: 1, b: 2, c: 5, material },
    { a: 1, b: 5, c: 4, material },
    { a: 0, b: 4, c: 5, material },
    { a: 0, b: 5, c: 3, material },
    { a: 2, b: 3, c: 5, material },
    { a: 0, b: 1, c: 4, material },
    { a: 0, b: 3, c: 2, material },
    { a: 0, b: 2, c: 1, material },
  ];
  return { positions, tris };
}

export function disc(radius: number, thickness: number, segs: number, material: MaterialKey): Mesh {
  const c = rotateY(cylinder(radius, thickness, segs, material), Math.PI / 2);
  return translate(c, [thickness / 2, 0, 0]);
}

const WINDOW_PROUD = 0.015;

export function windowPane(
  axis: "x" | "y",
  wallAt: number,
  u0: number,
  u1: number,
  z0: number,
  z1: number,
  material: MaterialKey,
): Mesh {
  const depth = 0.03;
  const size: Vec3 = axis === "x" ? [depth, u1 - u0, z1 - z0] : [u1 - u0, depth, z1 - z0];
  const origin: Vec3 = axis === "x" ? [wallAt - depth + WINDOW_PROUD, u0, z0] : [u0, wallAt - depth + WINDOW_PROUD, z0];
  return translate(box(size, material), origin);
}

export function banner(poleH: number, flagMat: MaterialKey): Mesh {
  const pole = translate(box([0.06, 0.06, poleH], "darkwood"), [-0.03, -0.03, 0]);
  const flag = translate(box([0.34, 0.04, 0.26], flagMat), [0.03, -0.02, poleH - 0.3]);
  return merge(pole, flag);
}

export function merlonRim(w: number, d: number, z: number, mw: number, mh: number, material: MaterialKey): Mesh {
  const parts: Mesh[] = [];
  const merlon = (x: number, y: number): void => {
    parts.push(translate(box([mw, mw, mh], material), [x, y, z]));
  };
  const step = mw * 2;
  for (let x = 0; x <= w - mw + 1e-6; x += step) {
    merlon(x, 0);
    merlon(x, d - mw);
  }
  for (let y = step; y <= d - mw - step + 1e-6; y += step) {
    merlon(0, y);
    merlon(w - mw, y);
  }
  return parts.length ? merge(...parts) : { positions: [], tris: [] };
}

export function merlonRing(
  radius: number,
  z: number,
  count: number,
  mw: number,
  mh: number,
  material: MaterialKey,
): Mesh {
  const parts: Mesh[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const m = rotateZ(translate(box([mw, mw, mh], material), [-mw / 2, -mw / 2, 0]), a);
    parts.push(translate(m, [Math.cos(a) * radius, Math.sin(a) * radius, z]));
  }
  return merge(...parts);
}

export function windmillSails(len: number, phase: number, material: MaterialKey): Mesh {
  const u = normalize([1, -1, 0]);
  const v = normalize([1, 1, -2]);
  const mul = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
  const lin = (s: number, t: number): Vec3 => add(mul(u, s), mul(v, t));
  const inner = 0.14,
    halfW = 0.15;
  const parts: Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const th = phase + Math.PI / 4 + i * (Math.PI / 2);
    const dc = Math.cos(th),
      ds = Math.sin(th);
    const a = add(lin(dc * inner, ds * inner), lin(-ds * halfW, dc * halfW));
    const b = add(lin(dc * len, ds * len), lin(-ds * halfW, dc * halfW));
    const c = add(lin(dc * len, ds * len), lin(ds * halfW, -dc * halfW));
    const e = add(lin(dc * inner, ds * inner), lin(ds * halfW, -dc * halfW));
    parts.push(quad(a, e, c, b, material));
  }
  return merge(...parts);
}
