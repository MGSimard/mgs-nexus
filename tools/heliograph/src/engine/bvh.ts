// A tree of boxes, so a ray tests a few dozen triangles instead of millions.
// Each node is 8 numbers: low corner, first child or item, high corner, item count (0 = has two children).
export interface Tree {
  nodes: Float32Array<ArrayBuffer>;
  order: Uint32Array<ArrayBuffer>;
}
const BINS = 12;
export function buildTree(lo: Float32Array, hi: Float32Array, n: number, leaf: number): Tree {
  const order = Uint32Array.from({ length: n }, (_, i) => i),
    nodes = new Float32Array(Math.max(1, 2 * n) * 8),
    info = new Uint32Array(nodes.buffer);
  const count = new Uint32Array(BINS),
    box = new Float32Array(BINS * 6),
    right = new Float32Array(BINS),
    stack = [0, 0, n];
  let used = 1;
  const area = (b: Float32Array, o: number) => {
    const x = b[o + 3]! - b[o]!,
      y = b[o + 4]! - b[o + 1]!,
      z = b[o + 5]! - b[o + 2]!;
    return x < 0 ? 0 : x * y + y * z + z * x;
  };
  const grow = new Float32Array(6),
    empty = (b: Float32Array, o: number) => {
      b[o] = b[o + 1] = b[o + 2] = Infinity;
      b[o + 3] = b[o + 4] = b[o + 5] = -Infinity;
    };
  const join = (b: Float32Array, o: number, l: Float32Array, lo0: number, h: Float32Array, h0: number) => {
    for (let k = 0; k < 3; k++) {
      if (l[lo0 + k]! < b[o + k]!) b[o + k] = l[lo0 + k]!;
      if (h[h0 + k]! > b[o + 3 + k]!) b[o + 3 + k] = h[h0 + k]!;
    }
  };
  while (stack.length) {
    const b = stack.pop()!,
      a = stack.pop()!,
      node = stack.pop()!,
      o = node * 8,
      all = new Float32Array(6),
      mids = new Float32Array(6);
    empty(all, 0);
    empty(mids, 0);
    for (let i = a; i < b; i++)
      for (let k = 0, q = order[i]! * 3; k < 3; k++, q++) {
        const l = lo[q]!,
          h = hi[q]!,
          c = l + h;
        if (l < all[k]!) all[k] = l;
        if (h > all[3 + k]!) all[3 + k] = h;
        if (c < mids[k]!) mids[k] = c;
        if (c > mids[3 + k]!) mids[3 + k] = c;
      }
    nodes.set(all.subarray(0, 3), o);
    nodes.set(all.subarray(3), o + 4);
    info[o + 3] = a;
    info[o + 7] = b - a;
    if (b - a <= leaf) continue;
    // Only the longest side is tried. Trying all three took three times as long and barely sped up the rays.
    const spans = [mids[3]! - mids[0]!, mids[4]! - mids[1]!, mids[5]! - mids[2]!],
      k = spans[0]! >= spans[1]! && spans[0]! >= spans[2]! ? 0 : spans[1]! >= spans[2]! ? 1 : 2,
      from = mids[k]!,
      fit = BINS / spans[k]!;
    let best = Infinity,
      axis = -1,
      cut = 0;
    if (spans[k]! > 1e-9) {
      count.fill(0);
      for (let i = 0; i < BINS; i++) empty(box, i * 6);
      for (let i = a; i < b; i++) {
        const q = order[i]! * 3,
          x = lo[q]!,
          y = lo[q + 1]!,
          z = lo[q + 2]!,
          X = hi[q]!,
          Y = hi[q + 1]!,
          Z = hi[q + 2]!,
          bin = Math.min(BINS - 1, ((lo[q + k]! + hi[q + k]! - from) * fit) | 0),
          o = bin * 6;
        count[bin]!++;
        if (x < box[o]!) box[o] = x;
        if (y < box[o + 1]!) box[o + 1] = y;
        if (z < box[o + 2]!) box[o + 2] = z;
        if (X > box[o + 3]!) box[o + 3] = X;
        if (Y > box[o + 4]!) box[o + 4] = Y;
        if (Z > box[o + 5]!) box[o + 5] = Z;
      }
      empty(grow, 0);
      let c = 0;
      for (let i = BINS - 1; i > 0; i--) {
        c += count[i]!;
        join(grow, 0, box, i * 6, box, i * 6 + 3);
        right[i] = c * area(grow, 0);
      }
      empty(grow, 0);
      c = 0;
      for (let i = 0; i < BINS - 1; i++) {
        c += count[i]!;
        join(grow, 0, box, i * 6, box, i * 6 + 3);
        const cost = c * area(grow, 0) + right[i + 1]!;
        if (c && c < b - a && cost < best) {
          best = cost;
          axis = k;
          cut = i + 1;
        }
      }
    }
    let m = (a + b) >> 1;
    if (axis >= 0) {
      m = a;
      for (let i = a; i < b; i++) {
        const q = order[i]! * 3;
        if (Math.min(BINS - 1, ((lo[q + axis]! + hi[q + axis]! - from) * fit) | 0) < cut) {
          const t = order[i]!;
          order[i] = order[m]!;
          order[m++] = t;
        }
      }
    }
    info[o + 3] = used;
    info[o + 7] = 0;
    stack.push(used, a, m, used + 1, m, b);
    used += 2;
  }
  return { nodes: nodes.slice(0, used * 8), order };
}
