import { hash } from "@/lib/hash";

export const HALF = 35;
export const TALL = 20;

export type Side = -1 | 1;
type Kind = "bow" | "hold" | "crates" | "tank" | "truss" | "ring" | "engine";

interface Spot {
  cx: number;
  cz: number;
  s: number;
  c: number;
}

interface Box extends Spot {
  tone: number;
  lost: number;
  angle: number;
  out: number;
  reach: number;
  depth: number;
  top: number;
  bottom: number;
}

interface Debris extends Box {
  pace: number;
  spin: number;
}

interface Face {
  s: number;
  c: number;
}

interface Module {
  kind: Kind;
  r: number;
  boxes: Box[];
  phase: number;
  own: number;
  faces: Face[];
  target: number;
  radii: Float64Array;
  wear: Float64Array;
  panels: Float64Array;
  panelTones: Float64Array;
  plates: Float64Array;
  innerPlates: Float64Array;
  finishes: Float64Array;
  windows: Float64Array;
  braces: Float64Array;
}

const TAU = Math.PI * 2;
const FACES = 8;
const EDGE = Math.tan(Math.PI / FACES);
const LIGHT_X = -0.52;
const LIGHT_Z = 0.85;

const hit = { z: 0, u: 0, nx: 0, nz: 0, id: 0, back: 0, backId: 0 };

const shine = (nx: number, nz: number) => 0.13 + 0.87 * Math.max(0, nx * LIGHT_X + nz * LIGHT_Z);

const prism = (x: number, r: number, faces: Face[]) => {
  let front = Infinity;
  let back = -Infinity;
  let f = 0;
  let b = 0;
  let nx = 0;
  let nz = 1;
  for (let i = 0; i < FACES; i++) {
    const face = faces[i];
    if (!face) continue;
    const { s, c } = face;
    if (Math.abs(c) < 1e-3) {
      if (x * s > r) return false;
      continue;
    }
    const z = (r - x * s) / c;
    if (c > 0 && z < front) {
      front = z;
      f = i;
      nx = s;
      nz = c;
    } else if (c < 0 && z > back) {
      back = z;
      b = i;
    }
  }
  if (front < back) return false;
  hit.z = front;
  hit.nx = nx;
  hit.nz = nz;
  hit.u = x * nz - front * nx;
  hit.id = f;
  hit.back = back;
  hit.backId = b;
  return true;
};

const crate = (x: number, box: Box) => {
  const { cx, cz, s, c, reach, depth } = box;
  const k = x - cx;
  let low = -Infinity;
  let high = Infinity;
  let byDepth = true;
  if (Math.abs(c) < 1e-3) {
    if (Math.abs(k * s) > depth) return false;
  } else {
    const a = (-depth - k * s) / c;
    const b = (depth - k * s) / c;
    low = Math.min(a, b);
    high = Math.max(a, b);
  }
  if (Math.abs(s) < 1e-3) {
    if (Math.abs(k * c) > reach) return false;
  } else {
    const a = (k * c - reach) / s;
    const b = (k * c + reach) / s;
    low = Math.max(low, Math.min(a, b));
    const top = Math.max(a, b);
    if (top < high) {
      high = top;
      byDepth = false;
    }
  }
  if (high < low) return false;
  hit.z = cz + high;
  if (byDepth) {
    const sign = Math.sign(c) || 1;
    hit.nx = s * sign;
    hit.nz = Math.abs(c);
    hit.u = k * c - high * s;
  } else {
    const sign = Math.sign(s) || 1;
    hit.nx = -c * sign;
    hit.nz = Math.abs(s);
    hit.u = k * s + high * c;
  }
  return true;
};

const KINDS: readonly Kind[] = ["hold", "crates", "tank", "truss", "hold", "ring", "crates", "tank"];

const draftOf = (row: number) => Math.floor(hash(row, 201) * KINDS.length);

const kindOf = (row: number, total: number): Kind => {
  if (row === 0) return "bow";
  if (row === total - 1) return "engine";
  const draft = draftOf(row);
  const kind = KINDS[draft] ?? "hold";
  return kind === KINDS[draftOf(row - 1)] ? (KINDS[(draft + 1) % KINDS.length] ?? "hold") : kind;
};

const NOWHERE: Spot = { cx: 0, cz: 0, s: 0, c: 0 };

const TARGETS: Partial<Record<Kind, number>> = { bow: 7, ring: 17, truss: 7, crates: 9, engine: 7 };

const table = (length: number, valueAt: (i: number) => number) => Float64Array.from({ length }, (_, i) => valueAt(i));

const DECKS = 4;
const PANELS = 26;
const PLATES = 16;

const BOW = [
  { seed: 0, angle: 0, out: 13, reach: 9, depth: 5, top: 0, bottom: 11 },
  { seed: 1, angle: Math.PI, out: 13, reach: 9, depth: 5, top: 4, bottom: 11 },
  { seed: 2, angle: 0, out: 0, reach: 11, depth: 18, top: 9, bottom: 15 },
  { seed: 3, angle: 0, out: 0, reach: 12, depth: 14, top: 16, bottom: 18 },
];

const moduleOf = (row: number, total: number): Module => {
  const kind = kindOf(row, total);
  const r = kind === "tank" ? 11 + hash(row, 202) * 5 : 13 + hash(row, 202) * 7;
  const count = kind === "crates" ? 5 : kind === "hold" ? 2 : 0;
  const boxes =
    kind === "bow"
      ? BOW.map((box) => ({ ...box, ...NOWHERE, tone: 0.72 + hash(row, box.seed, 237) * 0.35, lost: 1 }))
      : Array.from({ length: count }, (_, i): Box => {
          const reach = kind === "crates" ? 4.5 + hash(row, i, 203) * 2.5 : 3 + hash(row, i, 204) * 2;
          const depth = kind === "crates" ? 4 + hash(row, i, 205) * 2 : 2.5;
          const top = kind === "crates" ? 1 + Math.floor(hash(row, i, 206) * 5) : 3 + Math.floor(hash(row, i, 206) * 5);
          return {
            tone: 0.72 + hash(row, i, 237) * 0.35,
            lost: hash(row, i, 7, 3, 231),
            angle: (i / count) * TAU + hash(row, i, 207) * 0.4,
            out: kind === "crates" ? 12 + hash(row, i, 208) * 4 : r + 1.5,
            reach,
            depth,
            top,
            bottom: Math.min(17, top + 7 + Math.floor(hash(row, i, 209) * 8)),
            ...NOWHERE,
          };
        });
  const phase = hash(row, 210) * TAU;
  const radiusAt = (line: number) => {
    if (kind === "hold") return line < 2 || line > TALL - 4 ? r - 2 : r;
    if (kind === "engine") return 7 + 10 * (line / (TALL - 1)) ** 1.6;
    if (kind === "ring") {
      if (line < 5 || line > 13) return 7;
      return line === 5 || line === 13 ? 25.5 : 27;
    }
    const over = Math.max(0, Math.abs(line - 9) - 4) / 5;
    return kind === "tank" ? r * Math.sqrt(Math.max(0, 1 - over * over)) : 0;
  };
  const plate = (salt: number, shift: number) =>
    table(FACES * PLATES * DECKS, (i) =>
      hash(row, Math.floor(i / (PLATES * DECKS)), Math.floor(i / DECKS) % PLATES, (i % DECKS) + shift, salt)
    );
  return {
    kind,
    r,
    boxes,
    phase,
    own: 0,
    faces: Array.from({ length: FACES }, () => ({ s: 0, c: 1 })),
    target: TARGETS[kind] ?? Math.round(r * 0.6),
    radii: table(TALL, radiusAt),
    wear: table(TALL, (line) => (0.04 + ((row * TALL + line) / (total * TALL)) * 0.62) * 0.8),
    panels: table(PANELS * DECKS, (i) => hash(row, Math.floor(i / DECKS), i % DECKS, 1, 231)),
    panelTones: table(PANELS, (panel) => hash(row, panel, kind === "ring" ? 236 : 234)),
    plates: plate(231, 0),
    innerPlates: plate(231, 9),
    finishes: plate(232, 0),
    windows: table(kind === "ring" ? PANELS : FACES, (i) => hash(row, i, kind === "ring" ? 235 : 233)),
    braces: table(4 * 3, (i) => hash(row, Math.floor(i / 3), i % 3, 2, 231)),
  };
};

const debrisOf = (row: number, side: Side) =>
  Array.from({ length: 9 }, (_, i): Debris => {
    const s = side + 2;
    const middle = 2 + hash(row, s, i, 221) * 15;
    const tall = 0.6 + hash(row, s, i, 222) * 2.4;
    return {
      tone: 0.62 * (0.7 + hash(row, i, 230) * 0.4),
      lost: 1,
      angle: hash(row, s, i, 223) * TAU,
      out: 5 + hash(row, s, i, 224) * 25,
      pace: 0.35 + hash(row, s, i, 225) * 0.9,
      spin: 1.5 + hash(row, s, i, 226) * 3,
      reach: 0.8 + hash(row, s, i, 227) * 2.8,
      depth: 0.7 + hash(row, s, i, 228) * 1.6,
      top: Math.round(middle - tall),
      bottom: Math.round(middle + tall),
      ...NOWHERE,
    };
  });

export const buildHull = (total: number) => {
  const modules = Array.from({ length: total }, (_, row) => moduleOf(row, total));
  const debris = modules.map((_, row) => ({ left: debrisOf(row, -1), right: debrisOf(row, 1) }));

  const place = (box: Box, angle: number, spin: number) => {
    box.cx = Math.sin(angle) * box.out;
    box.cz = Math.cos(angle) * box.out;
    box.s = Math.sin(spin);
    box.c = Math.cos(spin);
  };

  const turnRow = (row: number, turn: number) => {
    const part = modules[row];
    const loose = debris[row];
    if (!part || !loose) return;
    part.own = part.phase + turn * (part.kind === "ring" ? 1.7 : 1);
    for (const [i, face] of part.faces.entries()) {
      face.s = Math.sin(part.own + (i / FACES) * TAU);
      face.c = Math.cos(part.own + (i / FACES) * TAU);
    }
    for (const box of part.boxes) place(box, part.own + box.angle, part.own + box.angle);
    for (const side of [loose.left, loose.right]) {
      for (const box of side) {
        const angle = box.angle + turn * box.pace;
        place(box, angle, angle * box.spin);
      }
    }
  };

  const depths = new Float64Array(TALL);
  const lights = new Float64Array(TALL);

  const put = (line: number, depth: number, light: number) => {
    if (depth <= (depths[line] ?? 0)) return;
    depths[line] = depth;
    lights[line] = light;
  };

  const wreckColumn = (loose: Debris[], x: number) => {
    for (const box of loose) {
      if (!crate(x, box)) continue;
      const light = shine(hit.nx, hit.nz) * box.tone;
      const last = Math.min(TALL - 1, box.bottom);
      for (let line = Math.max(0, box.top); line <= last; line++) put(line, hit.z, light);
    }
  };

  const roundColumn = (
    { own, wear, panels }: Module,
    x: number,
    from: number,
    to: number,
    count: number,
    radiusAt: (line: number) => number,
    light: (line: number, lam: number, panel: number, part: number) => number
  ) => {
    let radius = -1;
    let depth = 0;
    let lam = 0;
    let panel = 0;
    let part = 0;
    for (let line = from; line <= to; line++) {
      const next = radiusAt(line);
      if (Math.abs(x) >= next) continue;
      if (next !== radius) {
        radius = next;
        const nx = x / radius;
        const nz = Math.sqrt(1 - nx * nx);
        const around = (((Math.asin(nx) - own) / TAU) * count) % count;
        const at = around < 0 ? around + count : around;
        panel = Math.floor(at);
        part = at - panel;
        depth = nz * radius;
        lam = shine(nx, nz);
      }
      if ((panels[panel * DECKS + Math.floor(line / 6)] ?? 1) < (wear[line] ?? 0)) continue;
      put(line, depth, light(line, lam, panel, part));
    }
  };

  const plateColumn = ({ radii, faces, wear, plates, innerPlates, finishes, windows }: Module, x: number) => {
    let radius = -1;
    let there = false;
    let depth = 0;
    let back = 0;
    let lam = 0;
    let edge = false;
    let plate = 0;
    let inner = 0;
    let lamp = false;
    for (let line = 0; line < TALL - 1; line++) {
      const next = radii[line] ?? 0;
      if (next !== radius) {
        radius = next;
        there = prism(x, radius, faces);
        if (there) {
          const column = Math.floor((hit.u + 40) / 5);
          depth = hit.z;
          back = hit.back;
          lam = shine(hit.nx, hit.nz);
          edge = Math.abs(hit.u) > radius * EDGE - 0.75;
          plate = (hit.id * PLATES + column) * DECKS;
          inner = (hit.backId * PLATES + column) * DECKS;
          lamp = (windows[hit.id] ?? 1) < 0.4 && Math.floor(hit.u + 40) % 3 === 0;
        }
      }
      if (!there) continue;
      const deck = Math.floor(line / 5);
      const worn = wear[line] ?? 0;
      if ((plates[plate + deck] ?? 1) < worn) {
        put(line, back, (innerPlates[inner + deck] ?? 1) >= worn && line % 4 === 0 ? 0.26 : 0.09);
      } else if (edge || line === 0 || line === TALL - 2) put(line, depth, 0.2 + lam * 0.85);
      else if (line % 5 === 0) put(line, depth, lam * 0.42);
      else if (lamp && (line === 8 || line === 11)) put(line, depth, 1.05);
      else {
        const finish = finishes[plate + deck] ?? 0;
        if (finish > 0.8) put(line, depth, line % 2 ? lam * 0.95 : lam * 0.3);
        else put(line, depth, lam * (0.62 + finish * 0.42));
      }
    }
  };

  const trussColumn = ({ own, wear, braces }: Module, x: number) => {
    const wide = 13;
    const near = (depth: number) => 0.22 + 0.78 * ((depth / wide + 1) / 2) ** 1.4;
    for (let i = 0; i < 4; i++) {
      const a = own + (i * TAU) / 4;
      const b = own + ((i + 1) * TAU) / 4;
      const ax = Math.sin(a) * wide;
      const az = Math.cos(a) * wide;
      const bx = Math.sin(b) * wide;
      const bz = Math.cos(b) * wide;
      const post = Math.abs(x - ax) < 0.9;
      const spans = x >= Math.min(ax, bx) && x <= Math.max(ax, bx);
      if (!post && x < Math.min(ax, bx) - 0.95) continue;
      if (!post && x > Math.max(ax, bx) + 0.95) continue;
      for (let line = 0; line < TALL - 1; line++) {
        if (post) put(line, az + 0.2, near(az));
        const bay = Math.floor(line / 9);
        if ((braces[i * 3 + bay] ?? 1) < (wear[line] ?? 0)) continue;
        const run = (line % 9) / 9;
        const along = (i + bay) % 2 ? run : 1 - run;
        const dx = ax + (bx - ax) * along;
        if (Math.abs(x - dx) < 0.95) {
          const depth = az + (bz - az) * along;
          put(line, depth, near(depth) * 0.85);
        }
        if (line % 9 === 0 && spans) {
          const at = Math.abs(bx - ax) < 0.1 ? 0 : (x - ax) / (bx - ax);
          const depth = az + (bz - az) * at;
          put(line, depth, near(depth));
        }
      }
    }
  };

  const boxColumn = ({ kind, boxes, wear }: Module, x: number) => {
    for (const box of boxes) {
      if (!crate(x, box)) continue;
      const lam = shine(hit.nx, hit.nz);
      const notch = Math.floor(hit.u + 40) % 3;
      const body = lam * box.tone * (notch === 0 ? 0.55 : 1);
      for (let line = box.top; line <= box.bottom; line++) {
        if (box.lost < (wear[line] ?? 0)) continue;
        if (kind === "bow" && line === 12 && notch !== 0) put(line, hit.z, 1.05);
        else put(line, hit.z, line === box.top || line === box.bottom ? 0.15 + lam * 0.9 : body);
      }
    }
  };

  const collarRadius = (line: number) => (line === TALL - 1 ? 7.5 : 6);
  const collarLight = (_line: number, lam: number, panel: number) => lam * (panel % 3 ? 0.9 : 0.5);

  const shipColumn = (part: Module, x: number) => {
    const { kind, radii, panelTones, windows } = part;
    if (Math.abs(x) < 3) {
      const nx = x / 3;
      const nz = Math.sqrt(1 - nx * nx);
      const light = 0.35 + shine(nx, nz) * 0.75;
      for (let line = kind === "bow" ? 7 : 0; line < TALL; line++) put(line, nz * 3, line % 5 < 3 ? light : 0.2);
    }
    if (kind !== "bow") roundColumn(part, x, 0, 1, 12, collarRadius, collarLight);
    roundColumn(part, x, TALL - 3, TALL - 1, 12, collarRadius, collarLight);

    const radiusAt = (line: number) => radii[line] ?? 0;
    if (kind === "hold") plateColumn(part, x);
    else if (kind === "truss") trussColumn(part, x);
    else if (kind === "engine") {
      roundColumn(part, x, 0, TALL - 2, 18, radiusAt, (_line, lam, panel) => lam * (panel % 2 ? 1 : 0.55));
    } else if (kind === "tank") {
      roundColumn(part, x, 0, TALL - 2, 10, radiusAt, (line, lam, panel, run) => {
        if (line === 5 || line === 13) return lam * 0.35;
        if (run < 0.12) return lam * 0.5;
        return lam * ((panelTones[panel] ?? 0) > 0.75 && line % 2 ? 0.55 : 1.02);
      });
    } else if (kind === "ring") {
      const hub = (_line: number, lam: number, _panel: number, run: number) => lam * (run < 0.15 ? 0.4 : 0.9);
      roundColumn(part, x, 0, 4, 8, radiusAt, hub);
      roundColumn(part, x, 5, 13, 26, radiusAt, (line, lam, panel, run) => {
        if (line === 5 || line === 13) return 0.15 + lam * 0.8;
        if (run < 0.16) return lam * 0.3;
        if ((line === 8 || line === 10) && (windows[panel] ?? 0) > 0.35) return 1.05;
        return lam * (0.55 + (panelTones[panel] ?? 0) * 0.45);
      });
      roundColumn(part, x, 14, TALL - 2, 8, radiusAt, hub);
    } else if (kind === "crates" && Math.abs(x) < 15) {
      put(2, 0, 0.5);
      put(16, 0, 0.5);
    }
    boxColumn(part, x);
  };

  const lightColumn = (row: number, side: Side, x: number, retired: boolean) => {
    depths.fill(-Infinity);
    lights.fill(0);
    const part = modules[row];
    const loose = debris[row];
    if (retired && loose) wreckColumn(side < 0 ? loose.left : loose.right, x);
    else if (part) shipColumn(part, x);
    return lights;
  };

  return { turnRow, lightColumn, targetAt: (row: number) => modules[row]?.target ?? 0 };
};
