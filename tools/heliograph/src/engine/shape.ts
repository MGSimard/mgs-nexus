// Shapes, in metres with z up. Everything in the world is made from these functions, so there are no model files.
export type V3 = [number, number, number];
export interface Mesh {
  pos: Float32Array<ArrayBuffer>;
  nor: Float32Array<ArrayBuffer>;
  idx: Uint32Array<ArrayBuffer>;
  /** The plain shape before detail, shown in Grey box and Wireframe. */
  block?: Mesh;
  /** Three numbers a corner, 0 to 255: the shade of its stone, how hollow its spot is, and how exposed. */
  marks?: Uint8Array<ArrayBuffer>;
  /** Two numbers a corner: its place on the material's image, in metres right of and above the middle. */
  paper?: Float32Array<ArrayBuffer>;
}

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: V3): V3 => scale(a, 1 / (Math.hypot(...a) || 1));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const scramble = (x: number) => {
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return (x ^ (x >>> 16)) >>> 0;
};
export const hash = (x: number, y = 0, z = 0) =>
  scramble(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) / 4294967296;
// Random values by position come from tables. Working each one out takes several times as long, and a big wall asks a hundred million times.
const M = 4095,
  SHUFFLE = new Uint16Array(M + 1),
  VALUE = new Float64Array(M + 1);
for (let i = 0; i <= M; i++) {
  SHUFFLE[i] = i;
  VALUE[i] = hash(i, 77);
}
for (let i = M; i > 0; i--) {
  const j = Math.floor(hash(i, 78) * (i + 1)),
    t = SHUFFLE[i]!;
  SHUFFLE[i] = SHUFFLE[j]!;
  SHUFFLE[j] = t;
}
/** Smooth random values from 0 to 1. */
export function noise(x: number, y: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z),
    u = x - i,
    v = y - j,
    w = z - k,
    a = u * u * (3 - 2 * u),
    b = v * v * (3 - 2 * v),
    c = w * w * (3 - 2 * w);
  const p = SHUFFLE[i & M]!,
    q = SHUFFLE[(i + 1) & M]!,
    pj = SHUFFLE[(p + j) & M]!,
    pJ = SHUFFLE[(p + j + 1) & M]!,
    qj = SHUFFLE[(q + j) & M]!,
    qJ = SHUFFLE[(q + j + 1) & M]!;
  const A = VALUE[(pj + k) & M]!,
    B = VALUE[(qj + k) & M]!,
    C = VALUE[(pJ + k) & M]!,
    D = VALUE[(qJ + k) & M]!,
    E = VALUE[(pj + k + 1) & M]!,
    F = VALUE[(qj + k + 1) & M]!,
    G = VALUE[(pJ + k + 1) & M]!,
    H = VALUE[(qJ + k + 1) & M]!;
  const e = A + (B - A) * a,
    f = C + (D - C) * a,
    g = E + (F - E) * a,
    h = G + (H - G) * a,
    m = e + (f - e) * b;
  return m + (g + (h - g) * b - m) * c;
}
/** Layers of noise around 0, from about -1 to 1. */
export function fbm(x: number, y: number, z: number, layers = 4) {
  let s = 0,
    a = 0.5;
  for (let i = 0; i < layers; i++) {
    s += a * (noise(x, y, z) - 0.5);
    [x, y, z] = [y * 2.03 + 7.1, z * 2.03 + 7.1, x * 2.03 + 7.1];
    a *= 0.5;
  }
  return s * 2;
}
/** Distance to the nearest joint between cut stones, and a number for the stone. */
export function blocks(u: number, v: number, w: number, h: number, seed = 0): [joint: number, stone: number] {
  const row = Math.floor(v / h),
    x = (u + hash(row, seed, 5) * w) / w,
    c = Math.floor(x);
  return [Math.min((0.5 - Math.abs(x - c - 0.5)) * w, (0.5 - Math.abs(v / h - row - 0.5)) * h), hash(c, row, seed)];
}

function normals(pos: ArrayLike<number>, idx: ArrayLike<number>) {
  const n = new Float32Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t]! * 3,
      b = idx[t + 1]! * 3,
      c = idx[t + 2]! * 3;
    const ux = pos[b]! - pos[a]!,
      uy = pos[b + 1]! - pos[a + 1]!,
      uz = pos[b + 2]! - pos[a + 2]!,
      vx = pos[c]! - pos[a]!,
      vy = pos[c + 1]! - pos[a + 1]!,
      vz = pos[c + 2]! - pos[a + 2]!;
    const x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx;
    for (const i of [a, b, c]) {
      n[i]! += x;
      n[i + 1]! += y;
      n[i + 2]! += z;
    }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!) || 1;
    n[i]! /= l;
    n[i + 1]! /= l;
    n[i + 2]! /= l;
  }
  return n;
}
const mesh = (pos: ArrayLike<number>, idx: ArrayLike<number>): Mesh => ({
  pos: new Float32Array(pos),
  nor: normals(pos, idx),
  idx: new Uint32Array(idx),
});
/** Gives every face its own corners, so edges stay hard. */
export function hard(m: Mesh): Mesh {
  const pos = new Float32Array(m.idx.length * 3);
  m.idx.forEach((v, i) => pos.set(m.pos.subarray(v * 3, v * 3 + 3), i * 3));
  return mesh(
    pos,
    Uint32Array.from({ length: m.idx.length }, (_, i) => i)
  );
}

/** A solid through a series of outlines with the same number of points. `loop` joins the last one to the first. */
export function loft(rings: V3[][], loop = false): Mesh {
  const k = rings[0]!.length,
    pos = rings.flat(2),
    idx: number[] = [];
  for (let r = 0; r < rings.length - (loop ? 0 : 1); r++)
    for (let i = 0; i < k; i++) {
      const a = r * k + i,
        b = r * k + ((i + 1) % k),
        s = (r + 1) % rings.length,
        c = s * k + i,
        d = s * k + ((i + 1) % k);
      idx.push(a, b, d, a, d, c);
    }
  if (!loop)
    for (const [r, flip] of [
      [0, true],
      [rings.length - 1, false],
    ] as const)
      for (let i = 1; i < k - 1; i++) {
        const a = r * k;
        idx.push(a, ...(flip ? [a + i + 1, a + i] : [a + i, a + i + 1]));
      }
  let volume = 0;
  const p = (i: number): V3 => [pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!];
  for (let t = 0; t < idx.length; t += 3) volume += dot(p(idx[t]!), cross(p(idx[t + 1]!), p(idx[t + 2]!)));
  if (volume < 0) for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2]!, idx[t + 1]!];
  return mesh(pos, idx);
}
export function box(size: V3, at: V3 = [0, 0, 0]): Mesh {
  const [x, y, z] = scale(size, 0.5),
    ring = (h: number): V3[] =>
      (
        [
          [-x, -y],
          [x, -y],
          [x, y],
          [-x, y],
        ] as const
      ).map(([a, b]) => add(at, [a, b, h]));
  return loft([ring(-z), ring(z)]);
}
/** A round solid standing on z: pairs of [radius, height]. */
export const turned = (profile: [radius: number, height: number][], sides = 48): Mesh =>
  loft(
    profile.map(([r, h]) =>
      Array.from({ length: sides }, (_, i): V3 => [
        r * Math.cos((i / sides) * 2 * Math.PI),
        r * Math.sin((i / sides) * 2 * Math.PI),
        h,
      ])
    )
  );
export const ball = (r: number, sides = 32): Mesh =>
  turned(
    Array.from({ length: sides / 2 + 1 }, (_, i) => [
      Math.max(1e-4, r * Math.sin((i / (sides / 2)) * Math.PI)),
      -r * Math.cos((i / (sides / 2)) * Math.PI),
    ]),
    sides
  );
/** Part of a ring seen from above, such as a curved step. Angles in degrees from +x, anticlockwise. */
export function arc(
  center: [number, number],
  inner: number,
  outer: number,
  from: number,
  to: number,
  bottom: number,
  top: number,
  parts = 40
): Mesh {
  return loft(
    Array.from({ length: parts + 1 }, (_, i): V3[] => {
      const a = (mix(from, to, i / parts) * Math.PI) / 180,
        c = Math.cos(a),
        s = Math.sin(a),
        at = (r: number, z: number): V3 => [center[0] + r * c, center[1] + r * s, z];
      return [at(inner, bottom), at(outer, bottom), at(outer, top), at(inner, top)];
    })
  );
}
/**
 * A surface through rows of points, with an image laid on it. `paper` gives each point's place on the image, in metres right of and above its middle.
 * `round` closes every row into a loop without a crease, and `thick` gives it a back and edges.
 */
export function skin(
  rows: V3[][],
  paper: (row: number, i: number) => [number, number],
  { round = false, thick = 0 } = {}
): Mesh {
  const k = rows[0]!.length,
    pos = rows.flat(2),
    on = rows.flatMap((r, j) => r.flatMap((_, i) => paper(j, i))),
    idx: number[] = [];
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < k - 1; i++) {
      const a = j * k + i;
      idx.push(a, a + 1, a + k + 1, a, a + k + 1, a + k);
    }
  const nor = normals(pos, idx);
  if (round)
    for (let j = 0; j < rows.length; j++) {
      const a = j * k * 3,
        b = a + (k - 1) * 3,
        n = unit([nor[a]! + nor[b]!, nor[a + 1]! + nor[b + 1]!, nor[a + 2]! + nor[b + 2]!]);
      for (let c = 0; c < 3; c++) nor[a + c] = nor[b + c] = n[c]!;
    }
  const front: Mesh = { pos: new Float32Array(pos), nor, idx: new Uint32Array(idx), paper: new Float32Array(on) };
  if (!thick) return front;
  const back: Mesh = {
    pos: front.pos.map((v, i) => v - nor[i]! * thick),
    nor: nor.map((v) => -v),
    idx: new Uint32Array(idx).reverse(),
    paper: front.paper,
  };
  const last = (rows.length - 1) * k,
    line = (n: number, at: (i: number) => number) => Array.from({ length: n }, (_, i) => at(i)),
    point = (m: Mesh, v: number): V3 => [m.pos[v * 3]!, m.pos[v * 3 + 1]!, m.pos[v * 3 + 2]!];
  const rims = [
    line(k, (i) => i),
    line(k, (i) => last + i),
    ...(round ? [] : [line(rows.length, (j) => j * k), line(rows.length, (j) => j * k + k - 1)]),
  ];
  return together(
    front,
    back,
    ...rims.map((r) =>
      skin(
        [front, back].map((m) => r.map((v) => point(m, v))),
        (_, i) => [on[r[i]! * 2]!, on[r[i]! * 2 + 1]!]
      )
    )
  );
}
/** Several meshes as one. Either all of them have a place on the image or none do. */
export function together(...all: Mesh[]): Mesh {
  const sum = (n: (m: Mesh) => number) => all.reduce((s, m) => s + n(m), 0),
    out: Mesh = {
      pos: new Float32Array(sum((m) => m.pos.length)),
      nor: new Float32Array(sum((m) => m.pos.length)),
      idx: new Uint32Array(sum((m) => m.idx.length)),
    };
  if (all.every((m) => m.paper)) out.paper = new Float32Array((out.pos.length / 3) * 2);
  let v = 0,
    t = 0;
  for (const m of all) {
    out.pos.set(m.pos, v * 3);
    out.nor.set(m.nor, v * 3);
    out.paper?.set(m.paper!, v * 2);
    for (const i of m.idx) out.idx[t++] = i + v;
    v += m.pos.length / 3;
  }
  return out;
}
/** Ground from a height formula. Where it returns less than `below`, there is no ground. */
export function land(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  cells: number,
  height: (x: number, y: number) => number,
  below = -2
): Mesh {
  const ny = Math.round((cells * (y1 - y0)) / (x1 - x0)),
    pos: number[] = [],
    idx: number[] = [];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= cells; i++) {
      const x = mix(x0, x1, i / cells),
        y = mix(y0, y1, j / ny);
      pos.push(x, y, height(x, y));
    }
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < cells; i++) {
      const a = j * (cells + 1) + i,
        b = a + 1,
        c = a + cells + 1,
        d = c + 1;
      if (Math.max(...[a, b, c, d].map((v) => pos[v * 3 + 2]!)) > below) idx.push(a, b, d, a, d, c);
    }
  return mesh(pos, idx);
}

/** Splits a shape until no edge is longer than `cell`, then pushes its surface in or out by a formula. `cell` can grow with distance, so detail goes where a player stands. */
export function rough(base: Mesh, cell: number | ((p: V3) => number), push: (p: V3, n: V3) => number): Mesh {
  const pos = Array.from(base.pos),
    done: number[] = [];
  let idx = Array.from(base.idx);
  const long = (a: number, b: number) =>
    Math.hypot(pos[a * 3]! - pos[b * 3]!, pos[a * 3 + 1]! - pos[b * 3 + 1]!, pos[a * 3 + 2]! - pos[b * 3 + 2]!) >
    (typeof cell === "number"
      ? cell
      : cell([
          (pos[a * 3]! + pos[b * 3]!) / 2,
          (pos[a * 3 + 1]! + pos[b * 3 + 1]!) / 2,
          (pos[a * 3 + 2]! + pos[b * 3 + 2]!) / 2,
        ]));
  for (let pass = 0; idx.length && pass < 16; pass++) {
    // Whether an edge splits depends on that edge alone, so both faces beside it agree and no gaps open.
    const middle = new Map<number, number>(),
      next: number[] = [];
    const mid = (a: number, b: number) => {
      const key = Math.min(a, b) * 67108864 + Math.max(a, b);
      let m = middle.get(key);
      if (m === undefined && !long(a, b)) middle.set(key, (m = -1));
      if (m === undefined) {
        m = pos.length / 3;
        pos.push(
          (pos[a * 3]! + pos[b * 3]!) / 2,
          (pos[a * 3 + 1]! + pos[b * 3 + 1]!) / 2,
          (pos[a * 3 + 2]! + pos[b * 3 + 2]!) / 2
        );
        middle.set(key, m);
      }
      return m;
    };
    for (let t = 0; t < idx.length; t += 3) {
      let a = idx[t]!,
        b = idx[t + 1]!,
        c = idx[t + 2]!,
        ab = mid(a, b),
        bc = mid(b, c),
        ca = mid(c, a);
      const n = +(ab >= 0) + +(bc >= 0) + +(ca >= 0);
      if (!n) {
        done.push(a, b, c);
        continue;
      }
      if (n === 3) {
        next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
        continue;
      }
      while (n === 1 ? ab < 0 : ca >= 0) [a, b, c, ab, bc, ca] = [b, c, a, bc, ca, ab];
      if (n === 1) next.push(a, ab, c, ab, b, c);
      else next.push(ab, b, bc, a, ab, bc, a, bc, c);
    }
    idx = next;
  }
  for (const i of idx) done.push(i);
  idx = done;
  const flat = normals(pos, idx);
  for (let i = 0; i < pos.length; i += 3) {
    const n: V3 = [flat[i]!, flat[i + 1]!, flat[i + 2]!],
      d = push([pos[i]!, pos[i + 1]!, pos[i + 2]!], n);
    pos[i]! += n[0] * d;
    pos[i + 1]! += n[1] * d;
    pos[i + 2]! += n[2] * d;
  }
  return { ...mesh(pos, idx), block: hard(base) };
}
