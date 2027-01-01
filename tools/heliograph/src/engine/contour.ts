// Turns a distance formula into triangles that follow every sharp edge.
// Space is split into cubes, small ones only where the surface is. Each cube on the surface gets one point, placed where the
// planes through it meet, so corners and creases stay crisp (dual contouring, Ju et al. 2002).
import type { Mesh, V3 } from "./shape.ts";

/** Distance from a point to the surface, below 0 inside. `s` is the smallest detail worth making there, so a formula can leave out what wouldn't show. */
export type Solid = (x: number, y: number, z: number, s: number) => number;
export type Size = (x: number, y: number, z: number) => number;
/** A formula can leave a number from 0 to 1 here for the stone it's in. Each stone then gets its own shade. */
export const mark = { tone: 0.5 };

/** Math.hypot guards against overflow and is many times slower, which shows after a hundred million calls. */
export const length = (x: number, y: number, z = 0) => Math.sqrt(x * x + y * y + z * z);
const DEPTH = 12,
  N = 1 << DEPTH,
  ROW = N + 1,
  LIMIT = 1.6e6;
const grow = <T extends Int32Array | Uint32Array | Float64Array | Float32Array | Uint8Array>(a: T, need: number): T => {
  if (need <= a.length) return a;
  const b = new (a.constructor as new (n: number) => T)(Math.max(need, a.length * 2));
  b.set(a as never);
  return b;
};
/** Numbers by whole-number key. A Map would do, but takes several times as long and as much memory. */
class Table {
  keys = new Float64Array(1 << 15);
  values = new Float64Array(1 << 15);
  used = 0;
  slot(k: number) {
    const m = this.keys.length - 1;
    let i = ((Math.imul(k | 0, 0x9e3779b1) ^ Math.imul((k / 4294967296) | 0, 0x85ebca6b)) >>> 7) & m;
    while (this.keys[i] !== 0 && this.keys[i] !== k) i = (i + 1) & m;
    return i;
  }
  get(k: number) {
    const i = this.slot(k);
    return this.keys[i] === k ? this.values[i]! : undefined;
  }
  set(k: number, v: number) {
    if (this.used * 2 > this.keys.length) {
      const { keys, values } = this;
      this.keys = new Float64Array(keys.length * 2);
      this.values = new Float64Array(keys.length * 2);
      for (let i = 0; i < keys.length; i++)
        if (keys[i]) {
          const j = this.slot(keys[i]!);
          this.keys[j] = keys[i]!;
          this.values[j] = values[i]!;
        }
    }
    const i = this.slot(k);
    if (!this.keys[i]) this.used++;
    this.keys[i] = k;
    this.values[i] = v;
  }
}

/** `steep` is how fast the formula may change per metre. If a surface has holes, its formula is steeper than this. */
export function contour(
  solid: Solid,
  from: V3,
  to: V3,
  size: Size,
  steep = 1.6
): {
  pos: Float64Array;
  idx: Uint32Array;
  /** The formula without its finest detail, for questions about the shape around a spot. */ f: Size;
} {
  const mid = [0, 1, 2].map((k) => (from[k]! + to[k]!) / 2) as V3,
    hx = (to[0] - from[0]) / 2,
    hy = (to[1] - from[1]) / 2,
    hz = (to[2] - from[2]) / 2;
  // Cubes halve in size, so the biggest one is chosen to land on the finest size asked for.
  let least = Infinity;
  for (let i = 0; i < 729; i++)
    least = Math.min(
      least,
      size(
        from[0] + (hx * (i % 9)) / 4,
        from[1] + (hy * (Math.floor(i / 9) % 9)) / 4,
        from[2] + (hz * Math.floor(i / 81)) / 4
      )
    );
  const whole = 2 * Math.max(hx, hy, hz) * 1.0137;
  // Not quite centred, so the corners of cubes never land exactly on a flat side.
  const S = Math.min(whole * 2, least * 0.9999 * 2 ** Math.ceil(Math.log2(whole / least))),
    unit = S / N,
    ox = mid[0] - S * 0.50137,
    oy = mid[1] - S * 0.50071,
    oz = mid[2] - S * 0.50213;
  const f: Size = (x, y, z) =>
    Math.max(
      solid(x, y, z, size(x, y, z)),
      Math.abs(x - mid[0]) - hx,
      Math.abs(y - mid[1]) - hy,
      Math.abs(z - mid[2]) - hz
    );

  // ---------- the cubes ----------
  let child = new Int32Array(1 << 14),
    point = new Int32Array(1 << 14),
    signs = new Uint8Array(1 << 14),
    level = new Uint8Array(1 << 14),
    place = new Int32Array(3 << 14),
    nodes = 1,
    leaves = 0;
  const corners = new Table(),
    edges = new Table();
  let cross = new Float64Array(6 << 12),
    crossings = 0;
  const corner = (i: number, j: number, k: number) => {
    const key = 1 + i + ROW * (j + ROW * k);
    let v = corners.get(key);
    if (v === undefined) corners.set(key, (v = f(ox + i * unit, oy + j * unit, oz + k * unit)));
    return v;
  };
  function fill(n: number, i: number, j: number, k: number, l: number) {
    const w = N >> l,
      h = w * unit,
      x = ox + (i + w / 2) * unit,
      y = oy + (j + w / 2) * unit,
      z = oz + (k + w / 2) * unit;
    level[n] = l;
    point[n] = -1;
    child[n] = 0;
    place[n * 3] = i;
    place[n * 3 + 1] = j;
    place[n * 3 + 2] = k;
    // The smallest cubes only need their corners, which they share with their neighbours.
    if (l === DEPTH || h <= size(x, y, z)) {
      let s = 0;
      for (let c = 0; c < 8; c++)
        if (corner(i + (c & 1) * w, j + ((c >> 1) & 1) * w, k + (c >> 2) * w) < 0) s |= 1 << c;
      signs[n] = s;
      if (s && s !== 255 && ++leaves > LIMIT) throw new RangeError("too fine");
      return;
    }
    const v = f(x, y, z);
    if (Math.abs(v) > steep * h * 0.8660254) {
      signs[n] = v < 0 ? 255 : 0;
      return;
    }
    const first = nodes;
    nodes += 8;
    if (nodes > child.length) {
      child = grow(child, nodes);
      point = grow(point, nodes);
      signs = grow(signs, nodes);
      level = grow(level, nodes);
      place = grow(place, nodes * 3);
    }
    child[n] = first;
    const q = w >> 1;
    for (let c = 0; c < 8; c++) fill(first + c, i + (c & 1) * q, j + ((c >> 1) & 1) * q, k + (c >> 2) * q, l + 1);
  }
  /** Where the surface crosses an edge of a cube, and which way it faces there. Four cubes share each edge. */
  function crossing(i: number, j: number, k: number, axis: number, w: number, l: number, va: number, vb: number) {
    const key = ((1 + i + ROW * (j + ROW * k)) * 3 + axis) * 16 + l,
      known = edges.get(key);
    if (known !== undefined) return known;
    let x = ox + i * unit,
      y = oy + j * unit,
      z = oz + k * unit;
    const h = w * unit,
      at = (t: number) => f(axis === 0 ? x + t * h : x, axis === 1 ? y + t * h : y, axis === 2 ? z + t * h : z);
    let lo = 0,
      hi = 1,
      vl = va,
      vh = vb;
    for (let r = 0; r < 3; r++) {
      const t = Math.min(hi - (hi - lo) * 0.08, Math.max(lo + (hi - lo) * 0.08, lo + ((hi - lo) * vl) / (vl - vh))),
        v = at(t);
      if (v < 0 === vl < 0) {
        lo = t;
        vl = v;
      } else {
        hi = t;
        vh = v;
      }
      if (Math.abs(v) < h * 0.015) break;
    }
    const t = lo + ((hi - lo) * vl) / (vl - vh);
    if (axis === 0) x += t * h;
    else if (axis === 1) y += t * h;
    else z += t * h;
    const e = h * 0.05,
      a = f(x + e, y - e, z - e),
      b = f(x - e, y - e, z + e),
      c = f(x - e, y + e, z - e),
      d = f(x + e, y + e, z + e),
      nx = a - b - c + d,
      ny = -a - b + c + d,
      nz = -a + b - c + d,
      m = length(nx, ny, nz) || 1;
    const at0 = crossings++ * 6;
    cross = grow(cross, at0 + 6);
    cross[at0] = x;
    cross[at0 + 1] = y;
    cross[at0 + 2] = z;
    cross[at0 + 3] = nx / m;
    cross[at0 + 4] = ny / m;
    cross[at0 + 5] = nz / m;
    edges.set(key, crossings - 1);
    return crossings - 1;
  }

  // ---------- one point per cube ----------
  let pos = new Float64Array(3 << 12),
    points = 0;
  function pointOf(n: number) {
    if (point[n]! >= 0) return point[n]!;
    const i = place[n * 3]!,
      j = place[n * 3 + 1]!,
      k = place[n * 3 + 2]!,
      l = level[n]!,
      w = N >> l,
      h = w * unit,
      s = signs[n]!;
    let x = 0,
      y = 0,
      z = 0,
      many = 0;
    const met: number[] = [];
    if (s && s !== 255)
      for (let axis = 0; axis < 3; axis++)
        for (let c = 0; c < 8; c++) {
          if ((c >> axis) & 1) continue;
          const d = c | (1 << axis);
          if (((s >> c) & 1) === ((s >> d) & 1)) continue;
          const I = i + (c & 1) * w,
            J = j + ((c >> 1) & 1) * w,
            K = k + (c >> 2) * w,
            e =
              crossing(
                I,
                J,
                K,
                axis,
                w,
                l,
                corner(I, J, K),
                corner(i + (d & 1) * w, j + ((d >> 1) & 1) * w, k + (d >> 2) * w)
              ) * 6;
          met.push(e);
          x += cross[e]!;
          y += cross[e + 1]!;
          z += cross[e + 2]!;
          many++;
        }
    const x0 = ox + i * unit,
      y0 = oy + j * unit,
      z0 = oz + k * unit;
    if (many) {
      x /= many;
      y /= many;
      z /= many;
      // The point closest to all the planes at once. The small extra weight keeps it in the middle where they agree.
      let a = 0.012 * many,
        b = 0,
        c = 0,
        d = a,
        e = 0,
        g = a,
        p = 0,
        q = 0,
        r = 0;
      for (const o of met) {
        const nx = cross[o + 3]!,
          ny = cross[o + 4]!,
          nz = cross[o + 5]!,
          v = nx * (cross[o]! - x) + ny * (cross[o + 1]! - y) + nz * (cross[o + 2]! - z);
        a += nx * nx;
        b += nx * ny;
        c += nx * nz;
        d += ny * ny;
        e += ny * nz;
        g += nz * nz;
        p += nx * v;
        q += ny * v;
        r += nz * v;
      }
      const A = d * g - e * e,
        B = c * e - b * g,
        C = b * e - c * d,
        det = a * A + b * B + c * C;
      x += (A * p + B * q + C * r) / det;
      y += (B * p + (a * g - c * c) * q + (b * c - a * e) * r) / det;
      z += (C * p + (b * c - a * e) * q + (a * d - b * b) * r) / det;
    } else {
      // A bigger cube beside smaller ones can hold surface that none of its own corners noticed. Without a point here there would be a hole.
      x = x0 + h / 2;
      y = y0 + h / 2;
      z = z0 + h / 2;
      for (let t = 0; t < 2; t++) {
        const e = h * 0.05,
          v = f(x, y, z),
          nx = f(x + e, y, z) - v,
          ny = f(x, y + e, z) - v,
          nz = f(x, y, z + e) - v,
          m = length(nx, ny, nz) || 1;
        x -= (nx / m) * v;
        y -= (ny / m) * v;
        z -= (nz / m) * v;
      }
    }
    const o = points++ * 3;
    pos = grow(pos, o + 3);
    pos[o] = Math.min(x0 + h, Math.max(x0, x));
    pos[o + 1] = Math.min(y0 + h, Math.max(y0, y));
    pos[o + 2] = Math.min(z0 + h, Math.max(z0, z));
    return (point[n] = points - 1);
  }

  // ---------- joining the points ----------
  // Four cubes meet at every edge. Where the surface crosses it, their four points make a face.
  let idx = new Uint32Array(3 << 13),
    used = 0;
  const face = (a: number, b: number, c: number) => {
    if (a === b || b === c || c === a) return;
    idx = grow(idx, used + 3);
    idx[used++] = a;
    idx[used++] = b;
    idx[used++] = c;
  };
  const far = (a: number, b: number) =>
    (pos[a * 3]! - pos[b * 3]!) ** 2 +
    (pos[a * 3 + 1]! - pos[b * 3 + 1]!) ** 2 +
    (pos[a * 3 + 2]! - pos[b * 3 + 2]!) ** 2;
  /** The child of a cube on one side of it, or the cube itself when it has none. */
  const part = (n: number, c: number) => (child[n] ? child[n]! + c : n);
  /** The cubes around an edge along `d`: `b` is one step along the next axis, `c` along the one after, and `e` along both. */
  function around(a: number, b: number, c: number, e: number, d: number) {
    const u = 1 << ((d + 1) % 3),
      v = 1 << ((d + 2) % 3),
      o = 1 << d;
    if (child[a] || child[b] || child[c] || child[e]) {
      for (let w = 0; w < 2; w++) {
        const k = w * o;
        around(part(a, u | v | k), part(b, v | k), part(c, u | k), part(e, k), d);
      }
      return;
    }
    let n = a,
      near = u | v;
    if (level[b]! > level[n]!) {
      n = b;
      near = v;
    }
    if (level[c]! > level[n]!) {
      n = c;
      near = u;
    }
    if (level[e]! > level[n]!) {
      n = e;
      near = 0;
    }
    const first = (signs[n]! >> near) & 1;
    if (first === ((signs[n]! >> (near | o)) & 1)) return;
    const A = pointOf(a),
      B = pointOf(b),
      C = pointOf(c),
      E = pointOf(e),
      flip = !first;
    if (far(A, E) <= far(B, C)) {
      if (flip) {
        face(A, E, B);
        face(A, C, E);
      } else {
        face(A, B, E);
        face(A, E, C);
      }
    } else if (flip) {
      face(A, C, B);
      face(B, C, E);
    } else {
      face(A, B, C);
      face(B, E, C);
    }
  }
  /** Two cubes that share a side across `d`. */
  function beside(a: number, b: number, d: number) {
    if (!child[a] && !child[b]) return;
    const o = 1 << d,
      u = (d + 1) % 3,
      v = (d + 2) % 3;
    for (let c = 0; c < 4; c++) {
      const k = ((c & 1) << u) | ((c >> 1) << v);
      beside(part(a, k | o), part(b, k), d);
    }
    for (let w = 0; w < 2; w++) {
      const p = 1 << u,
        q = 1 << v;
      around(part(a, o | (w << v)), part(b, w << v), part(a, o | p | (w << v)), part(b, p | (w << v)), v);
      around(part(a, o | (w << u)), part(a, o | q | (w << u)), part(b, w << u), part(b, q | (w << u)), u);
    }
  }
  function within(n: number) {
    const f0 = child[n]!;
    if (!f0) return;
    for (let c = 0; c < 8; c++) within(f0 + c);
    for (let d = 0; d < 3; d++) {
      const u = (d + 1) % 3,
        v = (d + 2) % 3,
        o = 1 << d;
      for (let c = 0; c < 4; c++) {
        const k = ((c & 1) << u) | ((c >> 1) << v);
        beside(f0 + k, f0 + (k | o), d);
      }
      for (let w = 0; w < 2; w++) {
        const k = f0 + w * o;
        around(k, k + (1 << u), k + (1 << v), k + (1 << u) + (1 << v), d);
      }
    }
  }
  fill(0, 0, 0, 0, 0);
  within(0);
  return {
    pos: pos.slice(0, points * 3),
    idx: idx.slice(0, used),
    f: (x, y, z) =>
      Math.max(
        solid(x, y, z, Math.max(0.07, size(x, y, z))),
        Math.abs(x - mid[0]) - hx,
        Math.abs(y - mid[1]) - hy,
        Math.abs(z - mid[2]) - hz
      ),
  };
}

/** Smooths the shading where faces nearly agree and keeps it hard across a crease. Each corner also learns its stone, how hollow its spot is and how exposed. */
export function dress({ pos, idx, f }: ReturnType<typeof contour>, crease = 32): Mesh {
  const faces = idx.length / 3,
    n = new Float64Array(idx.length),
    limit = Math.cos((crease * Math.PI) / 180),
    count = new Uint32Array(pos.length / 3 + 1);
  for (let t = 0; t < faces; t++) {
    const a = idx[t * 3]! * 3,
      b = idx[t * 3 + 1]! * 3,
      c = idx[t * 3 + 2]! * 3,
      ux = pos[b]! - pos[a]!,
      uy = pos[b + 1]! - pos[a + 1]!,
      uz = pos[b + 2]! - pos[a + 2]!,
      vx = pos[c]! - pos[a]!,
      vy = pos[c + 1]! - pos[a + 1]!,
      vz = pos[c + 2]! - pos[a + 2]!;
    n[t * 3] = uy * vz - uz * vy;
    n[t * 3 + 1] = uz * vx - ux * vz;
    n[t * 3 + 2] = ux * vy - uy * vx;
    for (let k = 0; k < 3; k++) count[idx[t * 3 + k]! + 1]!++;
  }
  for (let i = 1; i < count.length; i++) count[i]! += count[i - 1]!;
  const fans = new Uint32Array(idx.length),
    next = count.slice();
  for (let c = 0; c < idx.length; c++) fans[next[idx[c]!]!++] = c;
  let P = new Float32Array(pos.length * 1.5),
    M = new Float32Array(pos.length * 1.5),
    marks = new Uint8Array(pos.length * 1.5),
    made = 0;
  const out = new Uint32Array(idx.length),
    sizes = new Float64Array(faces);
  for (let t = 0; t < faces; t++) sizes[t] = length(n[t * 3]!, n[t * 3 + 1]!, n[t * 3 + 2]!) || 1e-30;
  for (let v = 0; v < count.length - 1; v++) {
    const from = made,
      x = pos[v * 3]!,
      y = pos[v * 3 + 1]!,
      z = pos[v * 3 + 2]!;
    for (let i = count[v]!; i < count[v + 1]!; i++) {
      const c = fans[i]!,
        t = Math.floor(c / 3);
      let a = 0,
        b = 0,
        d = 0;
      for (let j = count[v]!; j < count[v + 1]!; j++) {
        const q = Math.floor(fans[j]! / 3);
        if (
          n[t * 3]! * n[q * 3]! + n[t * 3 + 1]! * n[q * 3 + 1]! + n[t * 3 + 2]! * n[q * 3 + 2]! >=
          limit * sizes[t]! * sizes[q]!
        ) {
          a += n[q * 3]!;
          b += n[q * 3 + 1]!;
          d += n[q * 3 + 2]!;
        }
      }
      const m = length(a, b, d) || 1;
      a /= m;
      b /= m;
      d /= m;
      let same = from;
      while (same < made && M[same * 3]! * a + M[same * 3 + 1]! * b + M[same * 3 + 2]! * d < 0.9998) same++;
      if (same === made) {
        made++;
        if (made * 3 > P.length) {
          P = grow(P, made * 3);
          M = grow(M, made * 3);
          marks = grow(marks, made * 3);
        }
        P.set([x, y, z], same * 3);
        M.set([a, b, d], same * 3);
        // Looked up a little way into this face, so two stones that share a corner each keep their own shade.
        const A = idx[t * 3]! * 3,
          B = idx[t * 3 + 1]! * 3,
          C = idx[t * 3 + 2]! * 3,
          px = x + ((pos[A]! + pos[B]! + pos[C]!) / 3 - x) * 0.4,
          py = y + ((pos[A + 1]! + pos[B + 1]! + pos[C + 1]!) / 3 - y) * 0.4,
          pz = z + ((pos[A + 2]! + pos[B + 2]! + pos[C + 2]!) / 3 - z) * 0.4;
        const hollow = 1 - f(px + a * 0.14, py + b * 0.14, pz + d * 0.14) / 0.14,
          worn = 1 + f(px - a * 0.05, py - b * 0.05, pz - d * 0.05) / 0.05;
        mark.tone = 0.5;
        f(px - a * 0.002, py - b * 0.002, pz - d * 0.002);
        marks[same * 3] = Math.round(Math.min(1, Math.max(0, mark.tone)) * 255);
        marks[same * 3 + 1] = Math.round(Math.min(1, Math.max(0, hollow)) * 255);
        marks[same * 3 + 2] = Math.round(Math.min(1, Math.max(0, worn)) * 255);
      }
      out[c] = same;
    }
  }
  return { pos: P.slice(0, made * 3), nor: M.slice(0, made * 3), idx: out, marks: marks.slice(0, made * 3) };
}
