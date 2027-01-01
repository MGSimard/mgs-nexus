// Solids you can join, cut and carve, described by distance formulas. `carve` turns one into a mesh with crisp edges.
// Sizes are in metres with z up. A part is a function, so making one costs nothing until it's carved.
import { type Size, type Solid, contour, dress, length, mark } from "./contour.ts";
import { type Mesh, type V3, cross, hash, noise, scale, sub, unit } from "./shape.ts";

export type { Size, Solid } from "./contour.ts";

// ---------- plain parts ----------
export const box = (size: V3, at: V3 = [0, 0, 0]): Solid => {
  const [a, b, c] = scale(size, 0.5);
  return (x, y, z) => {
    const u = Math.abs(x - at[0]) - a,
      v = Math.abs(y - at[1]) - b,
      w = Math.abs(z - at[2]) - c,
      m = Math.max(u, v, w);
    return m <= 0 ? m : length(Math.max(u, 0), Math.max(v, 0), Math.max(w, 0));
  };
};
export const ball =
  (r: number, at: V3 = [0, 0, 0]): Solid =>
  (x, y, z) =>
    length(x - at[0], y - at[1], z - at[2]) - r;
/** A round post from one point to another. Give two radiuses to taper it. */
export function post(from: V3, to: V3, r: number, r2 = r): Solid {
  const d = sub(to, from),
    l = length(d[0], d[1], d[2]),
    a = unit(d),
    lean = length(1, (r - r2) / l);
  return (x, y, z) => {
    const p = x - from[0],
      q = y - from[1],
      s = z - from[2],
      t = p * a[0] + q * a[1] + s * a[2],
      side = Math.sqrt(Math.max(0, p * p + q * q + s * s - t * t)) - (r + (r2 - r) * Math.min(1, Math.max(0, t / l)));
    return Math.max(side / lean, -t, t - l);
  };
}
/** Distance to an outline of [u, v] points, below 0 inside. */
function outline(points: [number, number][]) {
  const n = points.length;
  return (u: number, v: number) => {
    let d = Infinity,
      inside = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [a, b] = points[i]!,
        [c, e] = points[j]!,
        x = c - a,
        y = e - b,
        p = u - a,
        q = v - b,
        t = Math.min(1, Math.max(0, (p * x + q * y) / (x * x + y * y)));
      d = Math.min(d, (p - x * t) ** 2 + (q - y * t) ** 2);
      if (b > v !== e > v && u < (x * (v - b)) / y + a) inside = !inside;
    }
    return inside ? -Math.sqrt(d) : Math.sqrt(d);
  };
}
/** An outline of [x, y] points from one height to another: a floor, a wall seen from above, a platform. */
export const slab = (points: [number, number][], bottom: number, top: number): Solid => {
  const o = outline(points);
  return (x, y, z) => Math.max(o(x, y), bottom - z, z - top);
};
/** An outline of [x, z] points from one y to another: a facade, a gable, a doorway to cut. */
export const wall = (points: [number, number][], front: number, back: number): Solid => {
  const o = outline(points);
  return (x, y, z) => Math.max(o(x, z), front - y, y - back);
};
/** An outline of [x, z] points that moves and changes along y: a leaning wall, a vault, a cave. Every cut needs the same number of points. */
export function sweep(cuts: { y: number; points: [number, number][] }[]): Solid {
  const first = cuts[0]!,
    last = cuts.at(-1)!,
    now = first.points.map((p) => [...p] as [number, number]),
    o = outline(now);
  let steep = 0;
  for (let i = 1; i < cuts.length; i++)
    cuts[i]!.points.forEach((p, k) => {
      const q = cuts[i - 1]!.points[k]!;
      steep = Math.max(steep, length(p[0] - q[0], p[1] - q[1]) / (cuts[i]!.y - cuts[i - 1]!.y));
    });
  const lean = length(1, steep);
  let was = NaN;
  return (x, y, z) => {
    if (y !== was) {
      was = y;
      let i = 1;
      while (i < cuts.length - 1 && cuts[i]!.y < y) i++;
      const a = cuts[i - 1]!,
        b = cuts[i]!,
        t = Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y)));
      for (let k = 0; k < now.length; k++) {
        now[k]![0] = a.points[k]![0] + (b.points[k]![0] - a.points[k]![0]) * t;
        now[k]![1] = a.points[k]![1] + (b.points[k]![1] - a.points[k]![1]) * t;
      }
    }
    return Math.max(o(x, z) / lean, first.y - y, y - last.y);
  };
}
/** A rough tunnel or rail along a path: every point with its own radius. */
export function tube(path: [V3, radius: number][]): Solid {
  return (x, y, z) => {
    let d = Infinity;
    for (let i = 1; i < path.length; i++) {
      const [a, r] = path[i - 1]!,
        [b, q] = path[i]!,
        u = b[0] - a[0],
        v = b[1] - a[1],
        w = b[2] - a[2],
        t = Math.min(1, Math.max(0, ((x - a[0]) * u + (y - a[1]) * v + (z - a[2]) * w) / (u * u + v * v + w * w)));
      d = Math.min(d, length(x - a[0] - u * t, y - a[1] - v * t, z - a[2] - w * t) - r - (q - r) * t);
    }
    return d;
  };
}
/** A solid turned around z, from an outline of [radius, height] points: a column, a dome, a basin. */
export const lathe = (points: [number, number][], at: V3 = [0, 0, 0]): Solid => {
  const o = outline(points);
  return (x, y, z) => o(length(x - at[0], y - at[1]), z - at[2]);
};
/** Part of a ring seen from above, such as a curved step. Angles in degrees from +x, anticlockwise, less than 180 apart. */
export function pie(
  at: [number, number],
  inner: number,
  outer: number,
  from: number,
  to: number,
  bottom: number,
  top: number
): Solid {
  const [a, b] = [from, to].map((d) => (d * Math.PI) / 180) as [number, number],
    [c, q, e, g] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
  return (x, y, z) => {
    const u = x - at[0],
      v = y - at[1],
      r = length(u, v);
    return Math.max(u * q - v * c, v * e - u * g, inner - r, r - outer, bottom - z, z - top);
  };
}
/** A solid between flat sides: each one faces `way` and lies `off` metres from the middle. */
export const sides = (planes: { way: V3; off: number }[], at: V3 = [0, 0, 0]): Solid => {
  const list = planes.map((p) => ({ n: unit(p.way), off: p.off }));
  return (x, y, z) => {
    let d = -Infinity;
    for (const { n, off } of list) d = Math.max(d, (x - at[0]) * n[0] + (y - at[1]) * n[1] + (z - at[2]) * n[2] - off);
    return d;
  };
};
/** Ground from a height formula, solid all the way down. */
export const ground =
  (height: (x: number, y: number, s: number) => number): Solid =>
  (x, y, z, s) => {
    const h = height(x, y, s),
      e = 0.4,
      a = (height(x + e, y, s) - h) / e,
      b = (height(x, y + e, s) - h) / e;
    return (z - h) / Math.sqrt(1 + a * a + b * b);
  };
/** The opening under an arch, ready to cut: `width` across, straight up to `spring`, then round. It runs along y. */
export const arch =
  (width: number, spring: number, front: number, back: number, at: V3 = [0, 0, 0]): Solid =>
  (x, y, z) => {
    const u = x - at[0],
      h = z - at[2],
      o = h > spring ? length(u, h - spring) - width / 2 : Math.max(Math.abs(u) - width / 2, -h);
    return Math.max(o, front - (y - at[1]), y - at[1] - back);
  };
/** Straight steps that climb along y, solid underneath. */
export const stairs =
  (width: number, steps: number, rise: number, run: number, at: V3 = [0, 0, 0]): Solid =>
  (x, y, z) => {
    const v = y - at[1],
      h = z - at[2],
      k = Math.floor(v / run);
    let d = Infinity;
    for (let i = Math.max(0, k - 1); i <= Math.min(steps - 1, k + 1); i++)
      d = Math.min(d, Math.max(i * run - v, h - (i + 1) * rise));
    if (d === Infinity) d = k < 0 ? Math.max(-v, h - rise) : h - steps * rise;
    return Math.max(d, Math.abs(x - at[0]) - width / 2, v - steps * run, -h);
  };

// ---------- putting parts together. `r` rounds or bevels where they meet ----------
const soft = (a: number, b: number, r: number) => {
  const h = Math.max(r - Math.abs(a - b), 0) / (r || 1);
  return Math.min(a, b) - (h * h * r) / 4;
};
/** The harder of two, with a flat bevel `r` wide where they meet. */
export const bevel = (a: number, b: number, r: number) =>
  r > 0 ? Math.max(a, b, (a + b + r) * 0.70710678) : Math.max(a, b);
export const join =
  (...parts: Solid[]): Solid =>
  (x, y, z, s) => {
    let d = Infinity;
    for (const p of parts) d = Math.min(d, p(x, y, z, s));
    return d;
  };
export const melt =
  (r: number, ...parts: Solid[]): Solid =>
  (x, y, z, s) => {
    let d = Infinity;
    for (const p of parts) d = d === Infinity ? p(x, y, z, s) : soft(d, p(x, y, z, s), r);
    return d;
  };
export const cut =
  (a: Solid, b: Solid, r = 0): Solid =>
  (x, y, z, s) =>
    bevel(a(x, y, z, s), -b(x, y, z, s), r);
export const both =
  (a: Solid, b: Solid, r = 0): Solid =>
  (x, y, z, s) =>
    bevel(a(x, y, z, s), b(x, y, z, s), r);
export const thicker =
  (a: Solid, by: number): Solid =>
  (x, y, z, s) =>
    a(x, y, z, s) - by;
export const move =
  (a: Solid, by: V3): Solid =>
  (x, y, z, s) =>
    a(x - by[0], y - by[1], z - by[2], s);
/** Turned around z, in degrees, anticlockwise from above. */
export const spin = (a: Solid, degrees: number, at: [number, number] = [0, 0]): Solid => {
  const c = Math.cos((degrees * Math.PI) / 180),
    q = Math.sin((degrees * Math.PI) / 180);
  return (x, y, z, s) => {
    const u = x - at[0],
      v = y - at[1];
    return a(at[0] + c * u + q * v, at[1] - q * u + c * v, z, s);
  };
};
/** Copies around z, `count` of them, for columns in a ring. Make the first one on the +x side. */
export const ring =
  (a: Solid, count: number, at: [number, number] = [0, 0]): Solid =>
  (x, y, z, s) => {
    const u = x - at[0],
      v = y - at[1],
      r = length(u, v),
      w = (2 * Math.PI) / count,
      k = Math.round(Math.atan2(v, u) / w) * w,
      t = Math.atan2(v, u) - k;
    return a(at[0] + r * Math.cos(t), at[1] + r * Math.sin(t), z, s);
  };

// ---------- stone ----------
// Real stone breaks along planes. Everything here cuts with planes, and only the last few millimetres are noise.
/** Small bumps from `big` metres across down to what can be seen. They get lower as they get smaller. */
export function grain(x: number, y: number, z: number, s: number, big: number, k: number) {
  let d = 0;
  for (let w = big, i = 0; w > s * 2.2 && i < 9; w *= 0.47, i++) {
    d += (noise(x / w + i * 7.3, y / w, z / w) - 0.5) * k * w;
    k *= 0.86;
  }
  return d;
}
/** Edges chip more in some places than in others. */
const wear = (x: number, y: number, z: number, s: number, r: number) => {
  if (s > r * 2) return 0;
  const n = noise(x * 2.7 + 3, y * 2.7, z * 2.7);
  return r * (0.25 + 3.2 * Math.max(0, n - 0.55) + 0.5 * noise(x * 11, y * 11, z * 11 + 5));
};
/** Two pieces side by side, `e` metres from where they meet, each with its own surface. Only the step between them shows. */
const beside = (here: number, there: number, e: number, r: number) =>
  Math.min(bevel(here, Math.min(-e, there), r), bevel(there, Math.min(e, here), r));
/**
 * Hollows with sharp ridges between them, as if flakes had been struck off: `size` across and up to `deep` into the stone.
 * With `along` and `stretch` they become long grooves, the way a chisel or a glacier leaves them.
 */
export function flakes(
  a: Solid,
  size: number,
  deep: number,
  { along = [0, 0, 1], stretch = 1, seed = 0 }: { along?: V3; stretch?: number; seed?: number } = {}
): Solid {
  const near = cells(seed),
    A = unit(along),
    U = unit(cross(A, Math.abs(A[2]) < 0.8 ? [0, 0, 1] : [1, 0, 0])),
    V = cross(A, U);
  return (x, y, z, s) => {
    const d = a(x, y, z, s);
    if (s > size * 0.7) return d + deep * 0.5;
    if (d > deep * 3 || d < -deep * 4) return d;
    const u = (x * U[0] + y * U[1] + z * U[2]) / size,
      v = (x * V[0] + y * V[1] + z * V[2]) / size,
      w = (x * A[0] + y * A[1] + z * A[2]) / size / stretch,
      c = near(u, v, w);
    let least = 0.56;
    for (let i = 0; i < 32; i += 4) {
      const l = (u - c[i]!) ** 2 + (v - c[i + 1]!) ** 2 + (w - c[i + 2]!) ** 2 + c[i + 3]!;
      if (l < least) least = l;
    }
    return d + (1 - least / 0.56) * deep;
  };
}
/** The eight random points that could be nearest. They sit in the middle half of their cubes, so anything left out is at least .75 away. Points near each other ask for the same ones, so sets are kept. */
function cells(seed: number) {
  const sets = new Map<number, Float64Array<ArrayBuffer>>();
  let last = NaN,
    set = new Float64Array(32);
  return (x: number, y: number, z: number) => {
    const i = Math.floor(x - 0.5),
      j = Math.floor(y - 0.5),
      k = Math.floor(z - 0.5),
      key = (i * 1048583 + j) * 2097169 + k;
    if (key === last) return set;
    last = key;
    const known = sets.get(key);
    if (known) return (set = known);
    const out = new Float64Array(32);
    for (let c = 0; c < 8; c++) {
      const p = i + (c & 1),
        q = j + ((c >> 1) & 1),
        r = k + (c >> 2),
        e = Math.imul(p, 7349) ^ Math.imul(q, 9157) ^ Math.imul(r, 6271) ^ seed;
      out[c * 4] = p + 0.25 + hash(e, 1) * 0.5;
      out[c * 4 + 1] = q + 0.25 + hash(e, 2) * 0.5;
      out[c * 4 + 2] = r + 0.25 + hash(e, 3) * 0.5;
      out[c * 4 + 3] = hash(e, 9) * 0.22;
    }
    if (sets.size > 60000) sets.clear();
    sets.set(key, out);
    return (set = out);
  };
}
/** The columns around a spot: where each one stands, how long its pieces are, where they start, and its number. */
function grid(size: number, seed: number, each: (e: number) => [number, number, number]) {
  const sets = new Map<number, Float64Array<ArrayBuffer>>();
  let last = NaN,
    set = new Float64Array();
  return (x: number, y: number) => {
    const i = Math.floor(x / size),
      j = Math.floor(y / size),
      key = i * 1048583 + j;
    if (key === last) return set;
    last = key;
    const known = sets.get(key);
    if (known) return (set = known);
    const out = new Float64Array(125);
    for (let c = 0; c < 25; c++) {
      const p = i + (c % 5) - 2,
        q = j + Math.floor(c / 5) - 2,
        e = Math.imul(p, 7349) ^ Math.imul(q, 9157) ^ seed;
      out[c * 5] = p + 0.5 + (hash(e, 1) - 0.5) * 0.72;
      out[c * 5 + 1] = q + 0.5 + (hash(e, 2) - 0.5) * 0.72;
      out.set(each(e), c * 5 + 2);
    }
    sets.set(key, out);
    return (set = out);
  };
}
/**
 * Stone that cooled in columns, like basalt. They run along `along`, about `size` wide. Each has broken off at its own depth,
 * up to `deep` into the shape, so the shape you give is the most that's ever there.
 */
export function columns(
  a: Solid,
  {
    along,
    size,
    deep,
    length = size * 3.5,
    lean = 0.22,
    chip = 0.03,
    seed = 0,
  }: { along: V3; size: number; deep: number; length?: number; lean?: number; chip?: number; seed?: number }
): Solid {
  const A = unit(along),
    U = unit(cross(A, Math.abs(A[2]) < 0.8 ? [0, 0, 1] : [1, 0, 0])),
    V = cross(A, U),
    near = grid(size, seed, (e) => [length * (0.55 + 0.9 * hash(e, 3)), hash(e, 4) * 9, Math.imul(e, 31)]),
    cx = new Float64Array(25),
    cy = new Float64Array(25),
    top = new Float64Array(25),
    piece = new Int32Array(25),
    most = size * 0.4;
  // A column is broken across in a few places, and every piece has its own depth and tilt.
  const face = (g: number, d: number, p: number, q: number, along: number) => {
    const h = hash(g, 5),
      b = (h * 4294967296) >>> 0,
      n = (h * 4093) % 1,
      m = (h * 65521) % 1;
    return (
      d +
      deep * h * h +
      size * lean * ((n - 0.5) * p + (m - 0.5) * q) * 1.6 +
      lean * 0.12 * ((b & 255) / 255 - 0.5) * along
    );
  };
  return (x, y, z, s) => {
    const d = a(x, y, z, s),
      reach = deep + size * lean;
    if (d > reach || d < -reach * 2.8) return d;
    const px = x * U[0] + y * U[1] + z * U[2],
      py = x * V[0] + y * V[1] + z * V[2],
      t = x * A[0] + y * A[1] + z * A[2],
      u = px / size,
      v = py / size,
      set = near(px, py);
    let least = Infinity;
    for (let c = 0; c < set.length; c += 5) {
      const l = (u - set[c]!) ** 2 + (v - set[c + 1]!) ** 2;
      if (l < least) least = l;
    }
    const far = (Math.sqrt(least) + 0.85) ** 2,
      r = wear(x, y, z, s, chip);
    let n = 0;
    for (let c = 0; c < set.length; c += 5) {
      const X = set[c]!,
        Y = set[c + 1]!;
      if ((u - X) ** 2 + (v - Y) ** 2 > far) continue;
      const L = set[c + 2]!,
        T = t / L + set[c + 3]!,
        k = Math.floor(T),
        f = T - k,
        up = f > 0.5 ? 1 : -1,
        e = set[c + 4]!,
        here = face(e ^ k, d, u - X, v - Y, (f - 0.5) * L),
        end = (up > 0 ? 1 - f : f) * L;
      cx[n] = X;
      cy[n] = Y;
      top[n] = end > most ? here : beside(here, face(e ^ (k + up), d, u - X, v - Y, (f - 0.5 - up) * L), end, r * 0.7);
      piece[n++] = e ^ k;
    }
    // The side of a column only shows where the one beside it has broken off deeper. Elsewhere two sides touch inside solid rock.
    let best = Infinity,
      which = 0;
    for (let c = 0; c < n; c++) {
      if (top[c]! > best) continue;
      let side = -Infinity;
      const X = cx[c]!,
        Y = cy[c]!,
        l = (u - X) ** 2 + (v - Y) ** 2;
      for (let o = 0; o < n && side < best; o++) {
        if (o === c) continue;
        const m = Math.min(
          ((l - (u - cx[o]!) ** 2 - (v - cy[o]!) ** 2) / (2 * Math.sqrt((cx[o]! - X) ** 2 + (cy[o]! - Y) ** 2))) * size,
          top[o]!
        );
        if (m > side) side = m;
      }
      const m = bevel(top[c]!, side, r);
      if (m < best) {
        best = m;
        which = c;
      }
    }
    // Columns further off weren't looked at, so nothing beyond this distance is certain.
    mark.tone = hash(piece[which]!, 9);
    return Math.max(Math.min(most, Math.max(-most, best)), d);
  };
}
/**
 * Fitted stones in rows, with open joints. `across` and `up` give the directions of the rows, so the same call lays a floor or a wall.
 * Every stone sits a little differently, and its edges are worn.
 */
export function stones(
  a: Solid,
  {
    across,
    up,
    width,
    height,
    joint = 0.018,
    deep = 0.05,
    uneven = 0.012,
    chip = 0.02,
    seed = 0,
  }: {
    across: V3;
    up: V3;
    width: number;
    height: number;
    joint?: number;
    deep?: number;
    uneven?: number;
    chip?: number;
    seed?: number;
  }
): Solid {
  const U = unit(across),
    V = unit(up);
  return (x, y, z, s) => {
    const d = a(x, y, z, s),
      room = deep + uneven * 3;
    if (d > room || d < -room * 2.8) return d;
    const sway = s < 0.3 ? 0.05 * (noise(x * 1.3, y * 1.3, z * 1.3) - 0.5) : 0,
      u = x * U[0] + y * U[1] + z * U[2] + sway,
      v = x * V[0] + y * V[1] + z * V[2] + sway,
      row = Math.floor(v / height),
      r = wear(x, y, z, s, chip),
      gap = s > joint * 5 ? 0 : Math.max(joint, s * 1.1) / 2;
    let best = d + deep,
      tone = 0.1;
    for (let q = 0; q < 2; q++) {
      const k = q ? row + (v / height - row > 0.5 ? 1 : -1) : row,
        off = hash(k, seed, 5) * width * 3,
        c0 = Math.floor((u + off) / width),
        high = Math.abs(v / height - k - 0.5) * height - height / 2 + gap;
      if (high > best) continue;
      for (let p = 0; p < 2; p++) {
        const at = (u + off) / width,
          c = p ? c0 + (at - c0 > 0.5 ? 1 : -1) : c0;
        // Joints move a little from stone to stone. Both stones beside one agree on where it is.
        const lo = (c + (hash(c, k, seed + 1) - 0.5) * 0.5) * width,
          hi = (c + 1 + (hash(c + 1, k, seed + 1) - 0.5) * 0.5) * width,
          wide = Math.max(lo - u - off, u + off - hi) + gap;
        if (wide > best) continue;
        const top =
            d +
            uneven * hash(c, k, seed + 2) +
            uneven *
              1.5 *
              (((hash(c, k, seed + 3) - 0.5) * (u + off - lo)) / width +
                (hash(c, k, seed + 4) - 0.5) * (v / height - k)),
          m = bevel(bevel(top, wide, r), high, r);
        if (!gap && !p && !q) {
          mark.tone = 0.15 + 0.85 * hash(c, k, seed + 6);
          return Math.max(top, d);
        }
        if (m < best) {
          best = m;
          tone = 0.15 + 0.85 * hash(c, k, seed + 6);
        }
      }
    }
    mark.tone = tone;
    return Math.max(best, d);
  };
}
/** Layers that stand out by different amounts, like sandstone or slate. `up` is the direction they're stacked in. */
export function layers(
  a: Solid,
  { up, thick, deep, seed = 0 }: { up: V3; thick: number; deep: number; seed?: number }
): Solid {
  const V = unit(up);
  return (x, y, z, s) => {
    const d = a(x, y, z, s);
    if (d > deep || d < -deep * 2.8) return d;
    const t = (x * V[0] + y * V[1] + z * V[2]) / thick + 0.7 * noise(x * 0.35, y * 0.35, z * 0.35),
      k = Math.floor(t),
      f = t - k,
      o = f > 0.5 ? 1 : -1,
      m = beside(
        d + deep * hash(k, seed, 3),
        d + deep * hash(k + o, seed, 3),
        (o > 0 ? 1 - f : f) * thick,
        Math.min(0.02, thick * 0.2)
      );
    mark.tone = hash(k, seed, 4);
    return Math.max(m, d);
  };
}
/** A single loose stone, cut by random planes. */
export function boulder(size: V3, seed = 0, faces = 15): Solid {
  const planes = Array.from({ length: faces }, (_, i) => {
      const t = (i + 0.5) / faces,
        z = 1 - 2 * t,
        r = Math.sqrt(1 - z * z),
        a = i * 2.39996 + hash(i, seed) * 0.9;
      return {
        way: [r * Math.cos(a), r * Math.sin(a), z + (hash(i, seed, 2) - 0.5) * 0.3] as V3,
        off: 0.82 + 0.2 * hash(i, seed, 1),
      };
    }),
    list = planes.map((p) => ({ n: unit(p.way), off: p.off })),
    k = Math.min(...size) / 2;
  return (x, y, z, s) => {
    const u = (x / size[0]) * 2,
      v = (y / size[1]) * 2,
      w = (z / size[2]) * 2,
      r = wear(x, y, z, s, 0.05) / k;
    let d = -Infinity;
    for (const { n, off } of list)
      d = d === -Infinity ? u * n[0] + v * n[1] + w * n[2] - off : bevel(d, u * n[0] + v * n[1] + w * n[2] - off, r);
    mark.tone = 0.5;
    return d * k;
  };
}
/** The last touch for any stone: small unevenness down to the smallest thing a camera can see. */
export const weathered =
  (a: Solid, big = 0.5, k = 0.035): Solid =>
  (x, y, z, s) => {
    const d = a(x, y, z, s);
    return d > big * k * 2 + s * 2 || d < -big * k * 3 - s * 2 ? d : d + grain(x, y, z, s, big, k);
  };

// ---------- making it ----------
/** One camera to make detail for. Anything it can't see stays coarse. */
export interface CloseUp {
  eye: V3;
  right: V3;
  up: V3;
  fwd: V3;
  /** Half the picture's width at 1 m. */ half: number;
  /** Pixels across. */ pixels: number;
  /** A small picture of what it sees: how far, then how squarely it looks at the surface, from 0 to 1. What lies behind is hidden and needs no detail, and a surface seen edge-on needs less. */ depths?: {
    data: Float32Array;
    w: number;
    h: number;
  };
}
let closeUp: CloseUp | undefined,
  carved = false;
/** Runs a recipe with one camera in mind, and says whether it carved anything. Only carved shapes gain from being made again for a camera. */
export function forCamera<T>(c: CloseUp | undefined, run: () => T) {
  closeUp = c;
  carved = false;
  try {
    return { made: run(), carved };
  } finally {
    closeUp = undefined;
  }
}
function seenBy(c: CloseUp, usual: Size): Size {
  const pixel = ((2 * c.half) / c.pixels) * 1.7;
  return (x, y, z) => {
    const p = x - c.eye[0],
      q = y - c.eye[1],
      r = z - c.eye[2],
      far = length(p, q, r),
      size = Math.max(0.0016, Math.max(far, 0.4) * pixel),
      deep = p * c.fwd[0] + q * c.fwd[1] + r * c.fwd[2],
      off =
        Math.max(
          Math.abs(p * c.right[0] + q * c.right[1] + r * c.right[2]),
          (Math.abs(p * c.up[0] + q * c.up[1] + r * c.up[2]) * 16) / 9
        ) / c.half;
    let out = deep <= 0 ? 9 : off / deep - 1.03;
    const { depths } = c;
    if (out <= 0 && depths) {
      const i = Math.min(
          depths.w - 1,
          Math.max(
            0,
            Math.floor((((p * c.right[0] + q * c.right[1] + r * c.right[2]) / deep / c.half + 1) / 2) * depths.w)
          )
        ),
        j = Math.min(
          depths.h - 1,
          Math.max(
            0,
            Math.floor(((1 - (((p * c.up[0] + q * c.up[1] + r * c.up[2]) / deep / c.half) * 16) / 9) / 2) * depths.h)
          )
        );
      const o = (j * depths.w + i) * 2;
      if (far > depths.data[o]! * 1.03 + 0.35) out = 9;
      else return size / Math.sqrt(Math.max(0.05, depths.data[o + 1]!));
    }
    return out <= 0 ? size : Math.max(size, Math.min(size * (1 + out * 14), usual(x, y, z) * 2));
  };
}
/**
 * Makes a solid into a mesh. `cell` is the size of its smallest details and can change from place to place. Edges stay sharp at any size.
 * `plain` is the shape before the stonework, for Grey box. Finished pictures make everything again with detail for their own camera.
 */
export function carve(
  solid: Solid,
  { from, to, cell, plain, steep }: { from: V3; to: V3; cell: number | Size; plain?: Solid; steep?: number }
): Mesh {
  carved = true;
  const usual: Size = typeof cell === "number" ? () => cell : cell;
  let size = closeUp ? seenBy(closeUp, usual) : usual;
  const large = Math.max(...sub(to, from)) / 40,
    make = (f: Solid, s: Size) => {
      for (let k = 1; ; k *= 1.4)
        try {
          return dress(contour(f, from, to, k === 1 ? s : (x, y, z) => s(x, y, z) * k, steep));
        } catch (e) {
          if (!(e instanceof RangeError)) throw e;
        }
    };
  const m = make(solid, size);
  return closeUp ? m : { ...m, block: make(plain ?? solid, () => large) };
}
/** Detail grows coarser with distance from the places a player stands. `fine` is the size right beside them. */
export const around =
  (spots: V3[], fine: number, per = 0.012): Size =>
  (x, y, z) => {
    let d = Infinity;
    for (let i = 0; i < spots.length; i++) {
      const p = spots[i]!,
        l = (x - p[0]) ** 2 + (y - p[1]) ** 2 + (z - p[2]) ** 2;
      if (l < d) d = l;
    }
    return Math.max(fine, Math.sqrt(d) * per);
  };
