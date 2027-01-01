// Turns a world into arrays the graphics card can read, and answers "what is under this ray?" on the processor.
import { atlas, mapSignature } from "./maps.ts";
import { buildTree, type Tree } from "./bvh.ts";
import { type Mesh, type V3, cross, dot, sub, unit } from "./shape.ts";
import { type CloseUp, forCamera } from "./solid.ts";
import type { Kind, Lamp, Material, PbrMap, Shape, Sky, State, Thing, World } from "./world.ts";

export interface Made {
  mesh: Mesh;
  tree: Tree;
  tris: number;
  /** It can be made again with detail for one camera. */ carved: boolean;
}
const made = new Map<string, Made>();
export const forgetShapes = () => made.clear();
export const knows = (key: string) => made.has(key);
export const carvedShape = (key: string) => !!made.get(key)?.carved;
/** Keeps a shape that was made somewhere else. The ones unused for longest go when there are too many. */
export function learn(key: string, m: Made, needed: Set<string>) {
  made.set(key, m);
  let all = 0;
  for (const s of made.values()) all += s.tris;
  for (const [k, s] of made) {
    if (all < 2e7) break;
    if (!needed.has(k)) {
      made.delete(k);
      all -= s.tris;
    }
  }
}

export function makeShape(s: Shape, camera?: CloseUp): Made {
  const { made: mesh, carved } = forCamera(camera, () => s.make()),
    { pos, idx } = mesh,
    n = idx.length / 3,
    lo = new Float32Array(n * 3),
    hi = new Float32Array(n * 3);
  for (let t = 0; t < n; t++)
    for (let k = 0; k < 3; k++) {
      const a = pos[idx[t * 3]! * 3 + k]!,
        b = pos[idx[t * 3 + 1]! * 3 + k]!,
        c = pos[idx[t * 3 + 2]! * 3 + k]!;
      lo[t * 3 + k] = Math.min(a, b, c);
      hi[t * 3 + k] = Math.max(a, b, c);
    }
  const tree = buildTree(lo, hi, n, 4),
    sorted = new Uint32Array(idx.length);
  tree.order.forEach((t, i) => {
    sorted[i * 3] = idx[t * 3]!;
    sorted[i * 3 + 1] = idx[t * 3 + 1]!;
    sorted[i * 3 + 2] = idx[t * 3 + 2]!;
  });
  return { mesh: { ...mesh, idx: sorted }, tree, tris: n, carved };
}
function make(s: Shape): Made {
  let m = made.get(s.key);
  if (m) made.delete(s.key);
  else m = makeShape(s);
  made.set(s.key, m);
  return m;
}

/** Object to world as 3 rows of 4, from a position and degrees around x, then y, then z. */
function place(at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0]) {
  const [x, y, z] = turn.map((d) => (d * Math.PI) / 180) as V3,
    cx = Math.cos(x),
    sx = Math.sin(x),
    cy = Math.cos(y),
    sy = Math.sin(y),
    cz = Math.cos(z),
    sz = Math.sin(z);
  const r = [
    [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx],
    [sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx],
    [-sy, cy * sx, cy * cx],
  ] as [V3, V3, V3];
  const col = (i: number): V3 => [r[0][i]!, r[1][i]!, r[2][i]!];
  return {
    fwd: r.flatMap((row, i) => [...row, at[i]!]),
    inv: [0, 1, 2].flatMap((i) => [...col(i), -dot(col(i), at)]),
    r,
  };
}
/** A camera as an object sees it. */
export function cameraFor(t: Thing, c: CloseUp): CloseUp {
  const { r } = place(t.at, t.turn),
    back = (v: V3): V3 => [0, 1, 2].map((i) => r[0][i]! * v[0] + r[1][i]! * v[1] + r[2][i]! * v[2]) as V3;
  return { ...c, eye: back(sub(c.eye, t.at ?? [0, 0, 0])), right: back(c.right), up: back(c.up), fwd: back(c.fwd) };
}
const packCorner = (x: number, y: number, z: number, tone = 128, hollow = 0, worn = 0) => {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let a = x / s,
    b = y / s;
  if (z < 0) [a, b] = [(1 - Math.abs(b)) * (a >= 0 ? 1 : -1), (1 - Math.abs(a)) * (b >= 0 ? 1 : -1)];
  return (
    (Math.round(a * 1023) + 1023) |
    ((Math.round(b * 1023) + 1023) << 11) |
    (Math.round(tone / 17) << 22) |
    (Math.round((hollow / 255) * 7) << 26) |
    (Math.round((worn / 255) * 7) << 29)
  );
};
const KINDS: Kind[] = ["plain", "stone", "floor", "metal", "water", "dots", "glow"];
const THING = 36,
  MATERIAL = 60,
  LAMP = 12;

// Match fold and sampleMap in scene.wgsl so a pick through a grille reaches the same object as a camera ray.
const fold = (s: number) => {
  s = ((((s / 2) % 1) + 1) % 1) * 2;
  return s > 1 ? 2 - s : s;
};
function openAt(map: PbrMap, [x, z]: [number, number]) {
  const { width: w, height: h, pixels } = map.base;
  const u = Math.max(0, Math.min(w - 1, fold(x / map.size[0] + 0.5) * w - 0.5));
  const v = Math.max(0, Math.min(h - 1, fold(0.5 - z / map.size[1]) * h - 0.5));
  const left = Math.floor(u),
    top = Math.floor(v),
    fx = u - left,
    fy = v - top;
  const row = (y: number) => {
    const i = (y * w + left) * 4 + 3;
    return pixels[i]! * (1 - fx) + pixels[left + 1 < w ? i + 4 : i]! * fx;
  };
  return row(top) * (1 - fy) + row(Math.min(top + 1, h - 1)) * fy < 0.5;
}
/** How much of the dots pattern is lit, counting dim holes for less. scene.wgsl draws the pattern and uses the same number. */
const COVER = 0.020831;
const seedOf = (id: string) => {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x45d9f3b);
  return h >>> 12;
};

export interface Scene {
  maps: ReturnType<typeof atlas>;
  things: (Thing & { tris: number; low: V3; high: V3 })[];
  lamps: Lamp[];
  sky: Sky;
  tris: number;
  took: number;
  print: string;
  data: {
    things: ArrayBuffer;
    nodes: ArrayBuffer;
    verts: ArrayBuffer;
    tris: ArrayBuffer;
    materials: ArrayBuffer;
    lamps: ArrayBuffer;
    emitters: ArrayBuffer;
  };
  root: number;
  /** Lamps, and objects that glow. */
  lights: number;
  /** The light desk's sliders, in the order their light is stored. The first is always the sky. */
  layers: string[];
  /** Where each object's triangles start, for the full mesh and for the plain one. */
  draws: { full: [number, number]; block: [number, number] }[];
  pick(
    from: V3,
    dir: V3
  ):
    | {
        id: string;
        distance: number;
        at: V3;
        normal: V3;
        /** The ray hit it from within, so it started inside something solid. */ inside: boolean;
      }
    | undefined;
}
/** Everything that decides how the scene looks, short of its shaders. Two states with the same one share their light. */
export const scenePrint = (world: World, { things, lamps, sky }: ReturnType<World["build"]>) => {
  const used = [...new Set(things.map((t) => t.material))].map((id) => world.materials[id]);
  return JSON.stringify(
    [things.map((t) => [t.id, t.shape.key, t.at, t.turn, t.material, t.power, t.light]), lamps, sky, used],
    mapSignature
  );
};
/** `own` gives some objects a shape made just for this scene, such as with detail for one camera. */
export function buildScene(world: World, state: State, like?: Scene, own?: Map<string, Made>): Scene {
  const began = performance.now(),
    made = world.build(state),
    { things, lamps, sky } = made,
    print = scenePrint(world, made);
  if (like?.print === print) return like;
  const names = [...new Set(things.map((t) => t.material))],
    parts = new Map<
      string,
      {
        m: Made;
        root: number;
        first: number;
        block: number;
        blockN: number;
        /** How far past each corner its place on the image is, or 0 when it has none. */ paper: number;
      }
    >();
  const ids = new Set<string>();
  for (const t of things) {
    if (ids.has(t.id)) throw new Error(`Two objects are called "${t.id}".`);
    ids.add(t.id);
    if (!(t.material in world.materials))
      throw new Error(`"${t.id}" uses a material that doesn't exist, "${t.material}".`);
  }
  const lit = (t: Thing) => Math.max(...(world.materials[t.material]!.glow ?? [0])) * (t.power ?? 1) > 0;
  let nodeN = 0,
    vertN = 0,
    triN = 0;
  const keyOf = (t: Thing) => (own?.has(t.id) ? t.id : t.shape.key),
    list = things.map((t) => own?.get(t.id) ?? make(t.shape));
  things.forEach((t, i) => {
    if (parts.has(keyOf(t))) return;
    const m = list[i]!,
      b = m.mesh.block;
    parts.set(keyOf(t), {
      m,
      root: nodeN,
      first: triN,
      block: b ? triN + m.tris : triN,
      blockN: b ? b.idx.length / 3 : m.tris,
      paper: m.mesh.paper ? m.mesh.pos.length / 3 : 0,
    });
    nodeN += m.tree.nodes.length / 8;
    triN += m.tris + (b ? b.idx.length / 3 : 0);
    vertN += (m.mesh.pos.length * (m.mesh.paper ? 2 : 1) + (b?.pos.length ?? 0)) / 3;
  });
  const nodes = new Float32Array((nodeN + things.length * 2 + 1) * 8),
    nodeI = new Uint32Array(nodes.buffer),
    verts = new Float32Array(vertN * 4),
    vertI = new Int32Array(verts.buffer),
    tris = new Uint32Array(triN * 3);
  let v0 = 0;
  for (const p of parts.values()) {
    nodes.set(p.m.tree.nodes, p.root * 8);
    for (let i = p.root * 8; i < p.root * 8 + p.m.tree.nodes.length; i += 8)
      nodeI[i + 3]! += nodeI[i + 7] ? p.first : p.root;
    for (const [mesh, first] of [[p.m.mesh, p.first], ...(p.m.mesh.block ? [[p.m.mesh.block, p.block]] : [])] as [
      Mesh,
      number,
    ][]) {
      for (let i = 0, n = mesh.pos.length / 3; i < n; i++) {
        const o = (v0 + i) * 4;
        verts[o] = mesh.pos[i * 3]!;
        verts[o + 1] = mesh.pos[i * 3 + 1]!;
        verts[o + 2] = mesh.pos[i * 3 + 2]!;
        vertI[o + 3] = packCorner(
          mesh.nor[i * 3]!,
          mesh.nor[i * 3 + 1]!,
          mesh.nor[i * 3 + 2]!,
          mesh.marks?.[i * 3],
          mesh.marks?.[i * 3 + 1],
          mesh.marks?.[i * 3 + 2]
        );
      }
      for (let i = 0; i < mesh.idx.length; i++) tris[first * 3 + i] = mesh.idx[i]! + v0;
      v0 += mesh.pos.length / 3;
      if (mesh.paper)
        for (let i = 0, n = mesh.pos.length / 3; i < n; i++, v0++)
          verts.set([mesh.paper[i * 2]!, mesh.paper[i * 2 + 1]!], v0 * 4);
    }
  }
  const lo = new Float32Array(things.length * 3),
    hi = new Float32Array(things.length * 3),
    thingF = new Float32Array(Math.max(1, things.length) * THING),
    thingI = new Uint32Array(thingF.buffer),
    places = things.map((t) => place(t.at, t.turn));
  things.forEach((t, i) => {
    const p = parts.get(keyOf(t))!,
      { fwd, inv, r } = places[i]!,
      n = p.m.tree.nodes,
      mid = [0, 1, 2].map((k) => (n[k]! + n[k + 4]!) / 2) as V3,
      half = [0, 1, 2].map((k) => (n[k + 4]! - n[k]!) / 2) as V3,
      o = i * THING;
    for (let k = 0; k < 3; k++) {
      const c = dot(r[k as 0]!, mid) + (t.at?.[k] ?? 0),
        e = Math.abs(r[k as 0]![0]) * half[0] + Math.abs(r[k as 0]![1]) * half[1] + Math.abs(r[k as 0]![2]) * half[2];
      lo[i * 3 + k] = c - e;
      hi[i * 3 + k] = c + e;
    }
    thingF.set(inv, o);
    thingF.set(fwd, o + 12);
    thingI.set(
      [p.root, names.indexOf(t.material), p.first, lit(t) || world.materials[t.material]!.kind === "glow" ? 1 : 0],
      o + 24
    );
    thingF[o + 28] = t.power ?? 1;
    thingI[o + 30] = seedOf(t.id);
    thingI[o + 32] = p.paper;
  });
  const cutouts = things.map((t, i) => {
    const map = world.materials[t.material]!.pbr;
    if (map?.layer !== "cutout") return;
    thingI[i * THING + 31] = 1;
    return map;
  });
  const top = buildTree(lo, hi, things.length, 1),
    topI = new Uint32Array(top.nodes.buffer);
  for (let i = 0; i < top.nodes.length; i += 8)
    topI[i + 3] = topI[i + 7] ? top.order[topI[i + 3]!]! : topI[i + 3]! + nodeN;
  nodes.set(top.nodes, nodeN * 8);
  const maps = atlas(),
    mats = new Float32Array(names.length * MATERIAL);
  names.forEach((n, i) => {
    const m: Material = world.materials[n]!,
      normal = m.normalMap,
      decal = m.decal,
      weather = m.weather,
      volume = m.volume;
    mats.set(
      [
        ...m.color,
        KINDS.indexOf(m.kind),
        ...(m.color2 ?? m.color),
        m.rough ?? 0.8,
        m.metal ?? 0,
        m.bump ?? 0,
        m.grain ?? 4,
        m.wet ?? 0,
        ...(m.stretch ?? [1, 1, 1]),
        m.anisotropy ?? 0,
        ...(m.glow ?? [0, 0, 0]),
        volume?.ior ?? 0,
        ...maps.register(normal?.image),
        normal?.strength ?? 0,
        ...maps.register(decal?.image),
        normal?.metres ?? 1,
        ...(decal?.center ?? [0, 0]),
        ...(decal?.size ?? [1, 1]),
        weather?.tide ?? 0,
        weather?.salt ?? 0,
        weather?.polish ?? 0,
        weather?.scratches ?? 0,
        ...(volume?.absorption ?? [0, 0, 0]),
        volume?.scattering ?? 0,
        ...maps.register(m.detail?.image),
        m.detail?.metres ?? 1,
        ...maps.register(weather?.crust?.image),
        weather?.crust?.metres ?? 1,
        ...maps.register(m.pbr?.base),
        m.pbr?.size[0] ?? 1,
        ...maps.register(m.pbr?.response),
        m.pbr?.size[1] ?? 1,
        m.pbr?.strength ?? 1,
        m.pbr?.layer === "film" ? 1 : 0,
        m.pbr?.wrap ? 1 : 0,
        0,
      ],
      i * MATERIAL
    );
  });
  // Last, so that switching the sky leaves the other images where they are and the card can keep them.
  maps.register(sky.hdri?.image);

  const pick: Scene["pick"] = (from, dir) => {
    let best = Infinity,
      who = -1,
      tri = -1;
    const d = unit(dir);
    const enter = (n: number, o: V3, q: V3) => {
      let a = 0,
        b = best;
      for (let k = 0; k < 3; k++) {
        const x = (nodes[n * 8 + k]! - o[k]!) / (q[k]! || 1e-12),
          y = (nodes[n * 8 + 4 + k]! - o[k]!) / (q[k]! || 1e-12);
        a = Math.max(a, Math.min(x, y));
        b = Math.min(b, Math.max(x, y));
      }
      return a <= b;
    };
    const walk = (n: number, o: V3, q: V3, inside: number) => {
      const stack = [n];
      while (stack.length) {
        const at = stack.pop()!,
          first = nodeI[at * 8 + 3]!,
          count = nodeI[at * 8 + 7]!;
        if (!enter(at, o, q)) continue;
        if (!count) {
          stack.push(first, first + 1);
          continue;
        }
        if (inside < 0) {
          const m = places[first]!.inv,
            row = (i: number, p: V3, w: number) =>
              m[i * 4]! * p[0] + m[i * 4 + 1]! * p[1] + m[i * 4 + 2]! * p[2] + m[i * 4 + 3]! * w;
          walk(
            thingI[first * THING + 24]!,
            [row(0, from, 1), row(1, from, 1), row(2, from, 1)],
            [row(0, d, 0), row(1, d, 0), row(2, d, 0)],
            first
          );
          continue;
        }
        for (let i = first; i < first + count; i++) {
          const p = (k: number): V3 => {
              const v = tris[i * 3 + k]! * 4;
              return [verts[v]!, verts[v + 1]!, verts[v + 2]!];
            },
            a = p(0),
            e1 = sub(p(1), a),
            e2 = sub(p(2), a),
            c = cross(q, e2),
            det = dot(e1, c);
          if (Math.abs(det) < 1e-14) continue;
          const s = sub(o, a),
            u = dot(s, c) / det;
          if (u < 0 || u > 1) continue;
          const w = cross(s, e1),
            v = dot(q, w) / det;
          if (v < 0 || u + v > 1) continue;
          const t = dot(e2, w) / det;
          if (t > 1e-5 && t < best) {
            // In a mesh leaf, first indexes triangles. Only inside still names the object.
            const map = cutouts[inside],
              paper = map && thingI[inside * THING + 32]!;
            const on = (k: number, c: number) => verts[(tris[i * 3 + k]! + paper!) * 4 + c]!;
            if (
              map &&
              openAt(
                map,
                paper
                  ? ([0, 1].map((c) => on(0, c) * (1 - u - v) + on(1, c) * u + on(2, c) * v) as [number, number])
                  : [o[0] + t * q[0], o[2] + t * q[2]]
              )
            )
              continue;
            best = t;
            who = inside;
            tri = i;
          }
        }
      }
    };
    walk(nodeN, from, d, -1);
    if (who < 0) return;
    const p = (k: number): V3 => {
        const v = tris[tri * 3 + k]! * 4;
        return [verts[v]!, verts[v + 1]!, verts[v + 2]!];
      },
      n = cross(sub(p(1), p(0)), sub(p(2), p(0))),
      r = places[who]!.r,
      w = unit([dot(r[0], n), dot(r[1], n), dot(r[2], n)]);
    return {
      id: things[who]!.id,
      distance: best,
      at: [from[0] + d[0] * best, from[1] + d[1] * best, from[2] + d[2] * best],
      normal: dot(w, d) > 0 ? [-w[0], -w[1], -w[2]] : w,
      inside: dot(w, d) > 0,
    };
  };

  const layers = ["sky"],
    layerOf = (t: { id: string; light?: string }) => {
      const name = t.light ?? t.id.split(".")[0]!;
      let i = layers.indexOf(name);
      if (i < 0) i = layers.push(name) - 1;
      if (i > 7)
        throw new Error(
          `The light desk holds 7 groups of lamps, and "${name}" would be the eighth. Give some lamps the same \`light\`.`
        );
      return i;
    };
  // Objects that glow join the lamps. Each keeps a list of its triangles, so a ray can aim at a bright one more often than at a dim one.
  const glowing = things.flatMap((t, i) => (lit(t) ? [i] : [])),
    lights = lamps.length + glowing.length,
    lampF = new Float32Array(Math.max(1, lights) * LAMP),
    lampI = new Uint32Array(lampF.buffer),
    emitters: [tri: number, edge: number][] = [];
  lamps.forEach((l, i) => {
    lampF.set([...l.at, l.size, ...l.color.map((c) => c * l.power)], i * LAMP);
    lampI[i * LAMP + 7] = (l.hidden ? 1 : 0) + layerOf(l) * 2;
  });
  glowing.forEach((who, g) => {
    const t = things[who]!,
      m = world.materials[t.material]!,
      glow = m.glow!.map((c) => c * (t.power ?? 1)),
      strength = Math.max(...glow),
      part = parts.get(keyOf(t))!,
      { fwd, r } = places[who]!,
      first = emitters.length,
      faces: { a: V3; b: V3; c: V3; n: V3; edge: number }[] = [];
    let total = 0;
    const point = (k: number): V3 => {
      const v = tris[k]! * 4,
        p: V3 = [verts[v]!, verts[v + 1]!, verts[v + 2]!];
      return [0, 4, 8].map((o) => fwd[o]! * p[0] + fwd[o + 1]! * p[1] + fwd[o + 2]! * p[2] + fwd[o + 3]!) as V3;
    };
    for (let k = part.first; k < part.first + part.m.tris; k++) {
      const a = point(k * 3),
        b = point(k * 3 + 1),
        c = point(k * 3 + 2),
        x = cross(sub(b, a), sub(c, a)),
        n = unit(x),
        ny = Math.abs(n[0] * r[0][1] + n[1] * r[1][1] + n[2] * r[2][1]),
        w = (Math.hypot(...x) / 2) * (m.kind === "dots" ? (ny > 0.5 ? COVER : 0) : 1);
      if (w > 0) {
        total += w;
        faces.push({ a, b, c, n, edge: total });
        emitters.push([k, total]);
      }
    }
    for (let k = first; k < emitters.length; k++) emitters[k]![1] /= total;
    // The older modes need one point to stand for the whole object. It's the middle of the parts that aren't buried in rock.
    const open: V3[] = [],
      tries = 48;
    for (let k = 0; k < tries; k++) {
      const f = faces.find((f) => f.edge >= ((k + 0.5) / tries) * total) ?? faces.at(-1)!,
        u = Math.sqrt((k * 0.7548777 + 0.5) % 1),
        v = (k * 0.5698403 + 0.5) % 1,
        p = [0, 1, 2].map((i) => f.a[i]! * (1 - u) + f.b[i]! * u * (1 - v) + f.c[i]! * u * v + f.n[i]! * 0.03) as V3;
      if (!pick(p, f.n)?.inside) open.push(p);
    }
    const from = open.length ? open : faces.map((f) => f.a),
      mid = [0, 1, 2].map((i) => from.reduce((s, p) => s + p[i]!, 0) / from.length) as V3,
      k = (lamps.length + g) * LAMP;
    lampF.set(
      [
        ...mid,
        Math.max(...from.map((p) => Math.hypot(...sub(p, mid)))),
        ...glow.map((c) => (((c * total) / 2) * Math.max(1, open.length)) / tries),
        0,
        total * strength,
      ],
      k
    );
    lampI[k + 7] = layerOf(t) * 2;
    lampI.set([first, emitters.length - first, who], k + 9);
    thingI[who * THING + 29] = lamps.length + g + 1;
  });
  const emitterF = new Float32Array(Math.max(1, emitters.length) * 2),
    emitterI = new Uint32Array(emitterF.buffer);
  emitters.forEach(([tri, edge], i) => {
    emitterI[i * 2] = tri;
    emitterF[i * 2 + 1] = edge;
  });
  const corner = (a: Float32Array, i: number): V3 => [a[i * 3]!, a[i * 3 + 1]!, a[i * 3 + 2]!];
  return {
    things: things.map((t, i) => ({ ...t, tris: list[i]!.tris, low: corner(lo, i), high: corner(hi, i) })),
    lamps,
    sky,
    tris: list.reduce((s, m) => s + m.tris, 0),
    took: performance.now() - began,
    print,
    layers,
    maps,
    data: {
      things: thingF.buffer,
      nodes: nodes.buffer,
      verts: verts.buffer,
      tris: tris.buffer,
      materials: mats.buffer,
      lamps: lampF.buffer,
      emitters: emitterF.buffer,
    },
    root: nodeN,
    lights,
    pick,
    draws: things.map((t) => {
      const p = parts.get(keyOf(t))!;
      return { full: [p.first * 3, p.m.tris * 3], block: [p.block * 3, p.blockN * 3] };
    }),
  };
}
