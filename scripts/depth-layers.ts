import sharp, { type Sharp } from "sharp";

/** Left, top, right and bottom, measured on the capture drawn 960 pixels wide. */
export type Box = [left: number, top: number, right: number, bottom: number];

/**
 * From 0, the far end, to 1. Two numbers lean it, from the top edge to the bottom one, or from the middle of a round
 * layer to its rim. Four give each corner its own.
 */
type Near =
  | number
  | [top: number, bottom: number]
  | [topLeft: number, topRight: number, bottomRight: number, bottomLeft: number];

export interface Layer {
  box: Box;
  near: Near;
  /**
   * What is in the box:
   * - `text` (the default) stands on open ground, which rises to meet it as far as nothing else is there.
   * - `panel` has edges of its own and covers what is behind it. The box snaps to those edges.
   * - `scene` is a panel with a picture in it. The model looks at the picture, and `deep` says how far that may come
   *   out. A small picture gets less, and bulges out as a whole.
   * - `ink` is whatever stands out from the colour behind it, such as icons or lines on a pattern.
   * - `nodes` is a visual script. Each node is found by its header, and the wires hang between them.
   */
  as?: "text" | "panel" | "scene" | "ink" | "nodes";
  deep?: number;
  /** An ellipse that fills the box, instead of the box. */
  round?: boolean;
  /** Repeats the layer in a grid: how many across and down, and how far apart. */
  repeat?: [across: number, down: number, right: number, below: number];
}

export type Estimate = (picture: Sharp) => Promise<Sharp>;

const WIDTH = 1280;
const SCALE = WIDTH / 960;
/** How far around a piece of text the ground takes to rise to it. */
const RISE = 30;
/** How far a marked edge may be from the real one. */
const REACH = 5;
/** How much of what is behind a panel goes along with it. A panel cut right at its border drags the border's colour. */
const MARGIN = 3;
/** Below this size a picture bulges out as a whole. Cut out, the outline of what is in it would be ragged. */
const SMALL = 200;

interface Picture {
  data: Buffer;
  width: number;
  height: number;
}

const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const mix = (from: number, to: number, share: number) => from + (to - from) * share;

const distance = (a: number[], b: number[]) => a.reduce((sum, part, i) => sum + Math.abs(part - b[i]!), 0);

/** How near a point of a box is. */
const levelAt = (near: Near, [left, top, right, bottom]: Box, x: number, y: number) => {
  if (typeof near === "number") return near;
  const down = between((y - top) / (bottom - top), 0, 1);
  if (near.length === 2) return mix(near[0], near[1], down);
  const across = between((x - left) / (right - left), 0, 1);
  return mix(mix(near[0], near[1], across), mix(near[3], near[2], across), down);
};

/** The usual colour along a line through the picture, and how far the line strays from it. */
const lineOf = ({ data, width }: Picture, at: number, from: number, to: number, upright: boolean) => {
  const pixels: number[][] = [];
  for (let along = Math.round(from); along < to; along++) {
    const here = (upright ? along * width + at : at * width + along) * 3;
    pixels.push([data[here]!, data[here + 1]!, data[here + 2]!]);
  }
  const colour = [0, 1, 2].map((c) => pixels.map((pixel) => pixel[c]!).sort((a, b) => a - b)[pixels.length >> 1] ?? 0);
  const strays = pixels.reduce((sum, pixel) => sum + distance(pixel, colour), 0) / Math.max(1, pixels.length);
  return { colour, strays };
};

/** The outermost strong line near a marked side, so that a border and its shadow stay on the panel. */
const snap = (picture: Picture, at: number, from: number, to: number, upright: boolean, out: number) => {
  const { data, width, height } = picture;
  const limit = upright ? width : height;
  if (at <= 1 || at >= limit - 1) return between(at, 0, limit);
  const inset = (to - from) * 0.1;
  const lines: [place: number, strength: number][] = [];
  for (let place = Math.round(at) - REACH; place <= Math.round(at) + REACH; place++) {
    if (place < 1 || place >= limit) continue;
    let sum = 0;
    let count = 0;
    for (let along = Math.round(from + inset); along < to - inset; along += 2) {
      const here = (upright ? along * width + place : place * width + along) * 3;
      const before = here - (upright ? 3 : width * 3);
      sum += Math.min(
        60,
        [0, 1, 2].reduce((all, c) => all + Math.abs(data[here + c]! - data[before + c]!), 0)
      );
      count++;
    }
    lines.push([place, sum / Math.max(1, count)]);
  }
  const strongest = Math.max(...lines.map(([, strength]) => strength));
  const places = lines.filter(([, strength]) => strength >= strongest * 0.5).map(([place]) => place);
  const edge = out < 0 ? Math.min(...places) : Math.max(...places);
  const [outside, inside] = [edge + out * MARGIN, edge - out * MARGIN];
  if (Math.min(outside, inside) < 0 || Math.max(outside, inside) >= limit) return between(outside, 0, limit);
  // The picture tears along this line. When the panel has no border, looks like its ground and is plainer than what is
  // beside it, the tear goes on the panel, where it doesn't show.
  const [ground, panel] = [outside, inside].map((place) => lineOf(picture, place, Math.max(0, from), to, upright));
  const alike = places.length < 3 && distance(ground!.colour, panel!.colour) < 40;
  return alike && ground!.strays > 3 + panel!.strays * 3 ? inside : outside;
};

const snapped = (picture: Picture, [left, top, right, bottom]: Box): Box => [
  snap(picture, left, top, bottom, true, -1),
  snap(picture, top, left, right, false, -1),
  snap(picture, right, top, bottom, true, 1),
  snap(picture, bottom, left, right, false, 1),
];

const rounded = ({ width, height }: Picture, [left, top, right, bottom]: Box): Box => [
  between(Math.round(left), 0, width),
  between(Math.round(top), 0, height),
  between(Math.round(right), 0, width),
  between(Math.round(bottom), 0, height),
];

/** Grows or, with `grow` false, shrinks what is marked by this many pixels. */
const spread = (mask: Uint8Array, width: number, by: number, grow = true) => {
  const pass = (from: Uint8Array, step: number) => {
    const to = new Uint8Array(from.length);
    for (let i = 0; i < from.length; i++) {
      let hit = !grow;
      for (let k = -by; k <= by && hit !== grow; k++) hit = !!(from[i + k * step] ?? 0);
      to[i] = Number(hit);
    }
    return to;
  };
  return pass(pass(mask, 1), width);
};

/** The colour most of a box has. */
const groundOf = ({ data, width }: Picture, [left, top, right, bottom]: Box) => {
  const count = new Map<number, number>();
  for (let y = top; y < bottom; y += 2)
    for (let x = left; x < right; x += 2) {
      const at = (y * width + x) * 3;
      const key = ((data[at]! >> 3) << 10) | ((data[at + 1]! >> 3) << 5) | (data[at + 2]! >> 3);
      count.set(key, (count.get(key) ?? 0) + 1);
    }
  const [key = 0] = [...count].sort((a, b) => b[1] - a[1])[0] ?? [];
  const colour = [(key >> 10) << 3, ((key >> 5) & 31) << 3, (key & 31) << 3];
  return (x: number, y: number) =>
    colour.reduce((apart, part, i) => apart + Math.abs(data[(y * width + x) * 3 + i]! - part), 0);
};

const HEADER = 8;
/** How far a node may be from its neighbour before their heights stop depending on each other. */
const LOOSE = 150;

/** Different heights for the nodes. Neighbours need them to pass each other, but a big step tears the wires between. */
const heightsOf = (nodes: Box[], low: number, high: number, edge: number) => {
  const sizes = nodes.map(([left, , right]) => right - left).sort((a, b) => a - b);
  const calm = between((sizes[sizes.length >> 1] ?? 0) / 110, 0.35, 1);
  // A near node at the edge of the script would slide over what is beside it.
  const most = nodes.map(([, , right]) => mix(Math.min(high, 0.55), high, between((edge - right) / LOOSE, 0, 1)));
  const heights = nodes.map((_, i) => mix(low, most[i]!, 1 - ((i * 0.618) % 1)));
  for (let round = 0; round < 40; round++)
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1; j < nodes.length; j++) {
        const [a, b] = [nodes[i]!, nodes[j]!];
        const across = Math.max(a[0] - b[2], b[0] - a[2], 0);
        const down = Math.max(a[1] - b[3], b[1] - a[3], 0);
        const allowed = calm * (across ? 0.16 : 0.32) + Math.hypot(across, down) / LOOSE;
        const apart = heights[i]! - heights[j]!;
        const over = Math.abs(apart) - allowed;
        if (over <= 0) continue;
        heights[i]! -= (Math.sign(apart) * over) / 4;
        heights[j]! += (Math.sign(apart) * over) / 4;
      }
  return heights;
};

/** A node of a visual script is a light header over a black body. */
const findNodes = ({ data, width }: Picture, [left, top, right, bottom]: Box) => {
  const wide = right - left;
  const tall = bottom - top;
  const light = new Uint8Array(wide * tall);
  const black = new Uint8Array(wide * tall);
  for (let y = 0; y < tall; y++)
    for (let x = 0; x < wide; x++) {
      const at = ((y + top) * width + x + left) * 3;
      const sum = data[at]! + data[at + 1]! + data[at + 2]!;
      light[y * wide + x] = Number(sum > 330);
      black[y * wide + x] = Number(sum < 24);
    }
  // Writing on a header is dark and a wire over a body is light, so holes are closed before thin lines are dropped.
  const solid = spread(spread(spread(spread(light, wide, 1), wide, 1, false), wide, 2, false), wide, 2);
  const seen = new Uint8Array(wide * tall);
  const nodes: Box[] = [];
  for (let start = 0; start < solid.length; start++) {
    if (!solid[start] || seen[start]) continue;
    const queue = [start];
    seen[start] = 1;
    let [x0, y0, x1, y1] = [wide, tall, 0, 0];
    for (let at = queue.pop(); at !== undefined; at = queue.pop()) {
      const x = at % wide;
      const y = Math.floor(at / wide);
      [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
      for (const next of [x > 0 ? at - 1 : at, x < wide - 1 ? at + 1 : at, at - wide, at + wide])
        if (solid[next] && !seen[next]) {
          seen[next] = 1;
          queue.push(next);
        }
    }
    if (x1 - x0 < HEADER * 2.5 || y1 - y0 < HEADER / 2) continue;
    // The body goes on for as long as most of the line under it is black.
    let end = y1 + 1;
    const dark = (y: number) => {
      let count = 0;
      for (let x = x0; x <= x1; x++) count += black[y * wide + x]!;
      return count > (x1 - x0) * 0.4;
    };
    while (end < tall && (dark(end) || (end + 2 < tall && dark(end + 2)))) end++;
    // A node that runs off the script is cut off there, not just before.
    const edge = (at: number, limit: number) => (Math.abs(at - limit) < 10 ? limit : at);
    nodes.push([
      edge(left + x0 - 4, left),
      edge(top + y0 - 4, top),
      edge(left + x1 + 5, right),
      edge(top + end + 4, bottom),
    ]);
  }
  return nodes;
};

/** A cloth that lies on the ground and hangs from everything already placed on it. */
const drape = (map: Float32Array, held: Uint8Array, width: number, [left, top, right, bottom]: Box, sag: number) => {
  const STEP = 4;
  const wide = Math.ceil((right - left) / STEP);
  const tall = Math.ceil((bottom - top) / STEP);
  const fixed = new Float32Array(wide * tall).fill(-1);
  for (let y = 0; y < tall * STEP; y++)
    for (let x = 0; x < wide * STEP; x++) {
      const at = Math.min(bottom - 1, y + top) * width + Math.min(right - 1, x + left);
      const cell = Math.floor(y / STEP) * wide + Math.floor(x / STEP);
      if (held[at]) fixed[cell] = Math.max(fixed[cell]!, map[at]!);
      // It lies flat along its edges, so what is beside it stays straight.
      else if (x < STEP || y < STEP || x >= (wide - 1) * STEP || y >= (tall - 1) * STEP)
        fixed[cell] = Math.max(fixed[cell]!, 0);
    }
  let cloth = fixed.map((level) => Math.max(0, level));
  for (let round = 0; round < 500; round++) {
    const next = new Float32Array(cloth.length);
    for (let y = 0; y < tall; y++)
      for (let x = 0; x < wide; x++) {
        const at = y * wide + x;
        const around =
          cloth[x ? at - 1 : at]! +
          cloth[x < wide - 1 ? at + 1 : at]! +
          cloth[y ? at - wide : at]! +
          cloth[y < tall - 1 ? at + wide : at]!;
        next[at] = fixed[at]! >= 0 ? fixed[at]! : (around / 4) * sag;
      }
    cloth = next;
  }
  for (let y = top; y < bottom; y++)
    for (let x = left; x < right; x++) {
      if (held[y * width + x]) continue;
      const [cx, cy] = [between((x - left) / STEP - 0.5, 0, wide - 1), between((y - top) / STEP - 0.5, 0, tall - 1)];
      const [x0, y0] = [Math.floor(cx), Math.floor(cy)];
      const [x1, y1] = [Math.min(wide - 1, x0 + 1), Math.min(tall - 1, y0 + 1)];
      const row = (line: number) => mix(cloth[line * wide + x0]!, cloth[line * wide + x1]!, cx - x0);
      map[y * width + x] = mix(row(y0), row(y1), cy - y0);
    }
};

/** Draws the depth map of a capture from what is marked on it. Later layers go over earlier ones. */
export const drawLayers = async (file: string, layers: Layer[], estimate: Estimate) => {
  const { data, info } = await sharp(file).resize(WIDTH).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const picture: Picture = { data, width: info.width, height: info.height };
  const { width, height } = picture;
  const original = await sharp(file).metadata();
  const map = new Float32Array(width * height);
  const panels: Box[] = [];

  // Text keeps its own height where the ground rises to the text beside it.
  const text = new Uint8Array(width * height);

  const paint = (box: Box, near: Near, round = false, held = 0) => {
    const [left, top, right, bottom] = box;
    const [middle, centre] = [(left + right) / 2, (top + bottom) / 2];
    for (let y = top; y < bottom; y++)
      for (let x = left; x < right; x++) {
        const out = ((x + 0.5 - middle) / (middle - left)) ** 2 + ((y + 0.5 - centre) / (centre - top)) ** 2;
        if (round && out > 1) continue;
        map[y * width + x] =
          round && typeof near !== "number" ? mix(near[0], near[1], Math.sqrt(out)) : levelAt(near, box, x, y);
        text[y * width + x] = held;
      }
  };

  const place = async ({ near, as = "text", deep = 0.3, round }: Layer, marked: Box) => {
    const raw = rounded(picture, marked);
    if (as === "panel" || as === "scene") {
      const box = round ? raw : rounded(picture, snapped(picture, marked));
      const [left, top, right, bottom] = box;
      paint(box, near, round);
      panels.push(box);
      if (as === "panel") return;
      const zoom = original.width / width;
      const [wide, tall] = [right - left, bottom - top];
      const crop = sharp(file).extract({
        left: Math.round(left * zoom),
        top: Math.round(top * zoom),
        width: Math.floor(wide * zoom),
        height: Math.floor(tall * zoom),
      });
      const away = Math.hypot((left + right - width) / 2, (top + bottom - height) / 2);
      const relief = Math.min(deep, (0.5 * Math.min(wide, tall)) / Math.max(1, away));
      const seen = (await estimate(crop)).resize(wide, tall, { fit: "fill" }).greyscale();
      // A step tears when it moves further than it is wide, and it moves more the further it is from the middle.
      if (Math.min(wide, tall) < SMALL) seen.blur(Math.max(1, 0.15 * away * relief));
      const depth = await seen.raw().toBuffer();
      const channels = depth.length / (wide * tall);
      for (let y = 0; y < tall; y++)
        for (let x = 0; x < wide; x++) {
          // Flat along its frame, so that the frame stays straight.
          const sides = [
            left ? x : wide,
            top ? y : tall,
            right < width ? wide - x : wide,
            bottom < height ? tall - y : tall,
          ];
          const inside = between(Math.min(...sides) / (Math.min(wide, tall) * 0.12), 0, 1);
          map[(y + top) * width + x + left]! += (relief * inside * depth[(y * wide + x) * channels]!) / 255;
        }
      return;
    }
    if (as === "nodes") {
      const held = new Uint8Array(width * height);
      const nodes = findNodes(picture, raw);
      const [low, high] = typeof near === "number" ? [0, near] : near;
      const heights = heightsOf(nodes, low, high, raw[2]);
      nodes.forEach((node, i) => {
        const box = rounded(picture, node);
        paint(box, heights[i]!);
        for (let y = box[1]; y < box[3]; y++) held.fill(1, y * width + box[0], y * width + box[2]);
      });
      drape(map, held, width, raw, 0.9995);
      return;
    }
    const [left, top, right, bottom] = raw;
    if (as === "ink") {
      const apart = groundOf(picture, raw);
      const marks = new Uint8Array(width * height);
      for (let y = top; y < bottom; y++)
        for (let x = left; x < right; x++) marks[y * width + x] = Number(apart(x, y) > 90);
      spread(marks, width, 3).forEach((mark, i) => {
        if (mark) map[i] = levelAt(near, raw, i % width, Math.floor(i / width));
      });
      return;
    }
    // The rise stays on the panel the text is on.
    const on = panels.findLast(([l, t, r, b]) => l <= left && t <= top && r >= right && b >= bottom);
    const [l, t, r, b] = on ?? [0, 0, width, height];
    const apart = groundOf(picture, raw);
    const box: Box = [...raw];
    /** Whether something crosses the line just outside a side of the box, this far away from it. */
    const crossed = (side: 0 | 1 | 2 | 3, away: number) => {
      const line = side < 2 ? box[side] - away : box[side] - 1 + away;
      if (line < [l, t, 0, 0][side]! || line >= [width, height, r, b][side]!) return false;
      const [from, to] = side % 2 ? [box[0], box[2]] : [box[1], box[3]];
      for (let at = from; at < to; at++) if ((side % 2 ? apart(at, line) : apart(line, at)) > 60) return true;
      return false;
    };
    const sides = [0, 1, 2, 3] as const;
    let plain = 0;
    for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) plain += Number(apart(x, y) <= 60);
    // Text over a picture has no open ground around it, so there the picture rises with it.
    const open = plain > (right - left) * (bottom - top) * 0.45;
    // The box grows until it no longer cuts through a letter.
    if (open)
      for (const side of sides)
        for (let step = 0; step < 14 && crossed(side, 1); step++) box[side] += side < 2 ? -1 : 1;
    const rise = sides.map((side) => {
      if (!open) return RISE;
      for (let away = 1; away < RISE; away++) if (crossed(side, away)) return Math.max(1, away - 2);
      return RISE;
    }) as Box;
    for (let y = Math.max(t, box[1] - RISE); y < Math.min(b, box[3] + RISE); y++)
      for (let x = Math.max(l, box[0] - RISE); x < Math.min(r, box[2] + RISE); x++) {
        const across = Math.max((box[0] - x) / rise[0], (x - box[2] + 1) / rise[2], 0);
        const down = Math.max((box[1] - y) / rise[1], (y - box[3] + 1) / rise[3], 0);
        const away = Math.hypot(across, down);
        const at = y * width + x;
        if (away < 1 && !text[at]) map[at] = mix(levelAt(near, raw, x, y), map[at]!, away * away * (3 - 2 * away));
      }
    paint(box, near, false, 1);
  };

  for (const layer of layers) {
    const [across, down, right, below] = layer.repeat ?? [1, 1, 0, 0];
    for (let row = 0; row < down; row++)
      for (let column = 0; column < across; column++) {
        const [x, y] = [column * right, row * below];
        const [l, t, r, b] = layer.box;
        await place(layer, [l + x, t + y, r + x, b + y].map((side) => side * SCALE) as Box);
      }
  }
  const levels = Buffer.from(map.map((level) => Math.round(between(level, 0, 1) * 255)));
  return sharp(levels, { raw: { width, height, channels: 1 } });
};
