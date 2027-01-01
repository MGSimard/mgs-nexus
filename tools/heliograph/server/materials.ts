import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PNG } from "pngjs";

const root = join(import.meta.dirname, "../src/world/textures");
const output = join(root, "pbr");

// Height range in mm at the suggested scan width. Keep these fixed when changing resolution.
const recipes = {
  "mended-weave": { metres: 0.35, relief: 1.6 },
  "workshop-binding": { metres: 0.36, relief: 1.15 },
  "thread-door": { metres: 1.1, relief: 6 },
  "banded-mineral": { metres: 0.18, relief: 0.07 },
  "resonance-bronze": { metres: 0.4, relief: 0.18 },
  "shuttle-webbing": { metres: 0.48, relief: 3.2 },
  "rain-trails": { metres: 0.6, relief: 1.1, mask: "wetness" },
  "threshold-drain": { metres: 0.9, relief: 1.55, mask: "opacity" },
  "court-screen": { metres: 1.2, relief: 3.2, mask: "opacity" },
  "spring-terrace": { metres: 2, relief: 13 },
  "dry-basin": { metres: 3, relief: 24 },
  "ash-ice": { metres: 2, relief: 0.85 },
  "split-basalt": { metres: 2.5, relief: 21 },
  "honed-basalt": { metres: 1.5, relief: 1.45 },
  "brushed-alloy": { metres: 0.65, relief: 0.23 },
  "salt-crust": { metres: 1, relief: 4.5, mask: "deposit" },
} as const;
type Id = keyof typeof recipes;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const byte = (x: number) => Math.round(255 * clamp(x));
function smooth(a: number, b: number, value: number) {
  const t = clamp((value - a) / (b - a));
  return t * t * (3 - 2 * t);
}

// Clamp the ends. A thread on the bottom of a door must never affect its top edge.
function blur(field: Float32Array, w: number, h: number, radius: number) {
  function pass(src: Float32Array, lines: number, length: number, stride: number, step: number) {
    const dest = new Float32Array(src.length);
    for (let line = 0; line < lines; line++) {
      const start = line * step;
      let sum = src[start]! * (radius + 1);
      for (let k = 1; k <= radius; k++) sum += src[start + Math.min(k, length - 1) * stride]!;
      for (let k = 0; k < length; k++) {
        dest[start + k * stride] = sum / (2 * radius + 1);
        sum +=
          src[start + Math.min(length - 1, k + radius + 1) * stride]! - src[start + Math.max(0, k - radius) * stride]!;
      }
    }
    return dest;
  }
  return pass(pass(field, h, w, 1, w), w, h, w, 1);
}

function bake(id: Id) {
  const recipe = recipes[id],
    folder = join(output, id);
  mkdirSync(folder, { recursive: true });
  const { width: w, height: h, data } = PNG.sync.read(readFileSync(join(root, id + ".png")));
  const count = w * h,
    light = new Float32Array(count),
    heights = new Float32Array(count);
  const normal = Buffer.alloc(count * 3),
    orm = Buffer.alloc(count * 3);
  const depth = new Uint16Array(count),
    mask = Buffer.alloc(count),
    base = Buffer.alloc(count * 3);
  const histogram = new Uint32Array(256);
  for (let i = 0; i < count; i++) {
    const j = 4 * i;
    const y = (0.2126 * data[j]! + 0.7152 * data[j + 1]! + 0.0722 * data[j + 2]!) / 255;
    light[i] = y;
    histogram[byte(y)]!++;
  }
  const percentile = (p: number) => {
    let n = 0;
    for (let i = 0; i < 256; i++) if ((n += histogram[i]!) >= count * p) return i / 255;
    return 1;
  };
  const lo = percentile(0.015),
    range = Math.max(0.09, percentile(0.985) - lo);
  const near = blur(light, w, h, 1),
    broad = blur(near, w, h, Math.max(4, Math.round(w * 0.008)));
  let seed = 137;
  const frost = id === "ash-ice" ? new Float32Array(count) : undefined;
  if (frost) {
    const noise = frost.map(() => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296 - 0.5;
    });
    for (const radius of [2, 9, 36]) {
      const soft = blur(blur(noise, w, h, radius), w, h, radius);
      for (let i = 0; i < count; i++) frost[i] += soft[i]! * (2 * radius + 1) * 0.47;
    }
  }
  const physical = new Set<Id>([
    "threshold-drain",
    "court-screen",
    "rain-trails",
    "resonance-bronze",
    "brushed-alloy",
    "salt-crust",
  ]);
  for (let i = 0; i < count; i++) {
    const y = light[i]!,
      avg = near[i]!,
      local = broad[i]!;
    const tone = clamp((y - lo) / range),
      body = clamp((avg - lo) / range);
    const fine = (y - avg) / range,
      feature = (avg - local) / range;
    const r = data[4 * i]! / 255,
      g = data[4 * i + 1]! / 255,
      b = data[4 * i + 2]! / 255;
    const thread = smooth(0.055, 0.24, r - Math.max(g, b));
    let z = 0.5,
      rough = 0.7,
      metal = 0,
      coverage = 1;
    let red = r,
      green = g,
      blue = b;
    switch (id) {
      case "mended-weave":
      case "workshop-binding": {
        const stitch = thread * (id === "workshop-binding" ? 0.56 : 0.49);
        z = 0.13 + 0.38 * body + 0.23 * fine + 0.19 * feature + stitch;
        rough = 0.88 - 0.13 * tone - 0.19 * thread;
        break;
      }
      case "thread-door": {
        const inlay = smooth(0.4, 0.62, y) * smooth(0.28, 0.41, avg) * (1 - thread);
        z = 0.16 + 0.2 * body + 0.12 * fine + 0.36 * inlay + 0.62 * thread;
        rough = 0.73 - 0.14 * tone - 0.34 * inlay - 0.18 * thread;
        metal = inlay;
        break;
      }
      case "shuttle-webbing":
        z = 0.14 + 0.58 * smooth(0.015, 0.55, body) + 0.15 * fine + 0.19 * feature;
        rough = 0.83 - 0.21 * tone;
        break;
      case "banded-mineral":
        z = 0.5 + 0.24 * fine + 0.035 * feature;
        rough = 0.2 + 0.16 * Math.abs(fine) - 0.065 * tone;
        break;
      case "resonance-bronze": {
        const polish = smooth(0.06, 0.88, body);
        z = 0.5 + 0.38 * fine + 0.085 * feature;
        rough = 0.5 - 0.32 * polish + 0.2 * Math.abs(fine);
        metal = 0.62 + 0.38 * smooth(0.01, 0.44, tone);
        red = 0.57 + 0.36 * tone;
        green = 0.35 + 0.39 * tone;
        blue = 0.22 + 0.28 * tone;
        break;
      }
      case "brushed-alloy":
        z = 0.5 + 0.38 * fine + 0.16 * feature;
        rough = 0.4 - 0.22 * tone + 0.11 * Math.abs(fine);
        metal = 1;
        red = 0.63 + 0.2 * tone;
        green = red + 0.018;
        blue = red + 0.042;
        break;
      case "rain-trails":
        coverage = smooth(0.018, 0.24, y);
        z = Math.sqrt(clamp((0.55 * y + 0.45 * avg - 0.012) * 1.35)) * coverage;
        rough = 0.21 - 0.165 * coverage;
        red = 0.14;
        green = 0.18;
        blue = 0.2;
        break;
      case "threshold-drain":
        coverage = smooth(0.035, 0.115, y);
        z = 0.12 + 0.43 * smooth(0.07, 0.21, avg) + 0.19 * fine + 0.2 * smooth(0.36, 0.65, y);
        metal = 0.82 + 0.18 * tone;
        rough = 0.55 - 0.27 * tone;
        red = 0.31 + 0.38 * tone;
        green = red + 0.012;
        blue = red + 0.027;
        break;
      case "court-screen":
        coverage = y;
        z = 0.12 + 0.7 * smooth(0.17, 0.98, avg);
        rough = 0.38 - 0.12 * avg;
        metal = 1;
        red = 0.58;
        green = 0.55;
        blue = 0.5;
        break;
      case "dry-basin": {
        const crack = 1 - smooth(0.015, 0.44, 0.57 * tone + 0.43 * body);
        z = 0.68 - 0.59 * crack + 0.12 * fine + 0.16 * feature;
        rough = 0.88 + 0.085 * crack - 0.13 * tone;
        break;
      }
      case "spring-terrace":
        z = 0.14 + 0.6 * body + 0.17 * feature + 0.18 * fine;
        rough = 0.83 - 0.21 * tone + 0.13 * Math.abs(feature);
        break;
      case "ash-ice": {
        // Suspended ash is pigment. Only a separate, smooth frost field disturbs the interface.
        z = 0.5 + frost![i]!;
        rough = 0.15 + 0.32 * frost![i]!;
        break;
      }
      case "split-basalt":
        z = 0.12 + 0.67 * body + 0.21 * feature + 0.12 * fine;
        rough = 0.88 - 0.24 * tone;
        break;
      case "honed-basalt":
        z = 0.48 + 0.22 * fine + 0.34 * feature + 0.08 * body;
        rough = 0.52 - 0.22 * tone + 0.17 * Math.abs(fine);
        break;
      case "salt-crust":
        coverage = smooth(0.06, 0.92, tone);
        z = 0.11 + coverage * (0.4 + 0.37 * body + 0.27 * fine);
        rough = 0.46 + 0.41 * coverage;
        red = 0.23 + 0.62 * coverage;
        green = 0.24 + 0.59 * coverage;
        blue = 0.26 + 0.51 * coverage;
        break;
    }
    heights[i] = clamp(z);
    mask[i] = byte(coverage);
    base[3 * i] = byte(red);
    base[3 * i + 1] = byte(green);
    base[3 * i + 2] = byte(blue);
    orm[3 * i + 1] = byte(rough);
    orm[3 * i + 2] = byte(metal);
  }

  const slopeScale = (recipe.relief * w) / (1000 * recipe.metres);
  const edge = blur(heights, w, h, 1);
  for (let i = 0; i < count; i++) {
    heights[i] = 0.66 * heights[i]! + 0.34 * edge[i]!;
    depth[i] = Math.round(65535 * heights[i]!);
  }

  // Eight short horizon rays estimate only the occlusion within the relief.
  const steps = [1, 4, 12, 28];
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ];
  const horizon = dirs.map(([x, y]) => ({ x, y, delta: x + y * w, scale: slopeScale / Math.hypot(x, y) }));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = x + y * w,
        left = x ? i - 1 : i,
        right = x < w - 1 ? i + 1 : i;
      const up = y ? -w : 0,
        down = y < h - 1 ? w : 0;
      // PNG rows run down. A positive green normal points up in a +Y tangent frame.
      const nx =
        ((heights[left + up]! +
          2 * heights[left]! +
          heights[left + down]! -
          heights[right + up]! -
          2 * heights[right]! -
          heights[right + down]!) *
          slopeScale) /
        8;
      const ny =
        ((heights[left + down]! +
          2 * heights[i + down]! +
          heights[right + down]! -
          heights[left + up]! -
          2 * heights[i + up]! -
          heights[right + up]!) *
          slopeScale) /
        8;
      const k = 0.5 / Math.hypot(nx, ny, 1);
      normal[3 * i] = byte(0.5 + nx * k);
      normal[3 * i + 1] = byte(0.5 + ny * k);
      normal[3 * i + 2] = byte(0.5 + k);
      let blocked = 0;
      if (id !== "rain-trails" && id !== "ash-ice" && id !== "court-screen") {
        for (const dir of horizon) {
          let peak = 0;
          for (const step of steps) {
            const u = x + step * dir.x,
              v = y + step * dir.y;
            if (u < 0 || u >= w || v < 0 || v >= h) break;
            peak = Math.max(peak, ((heights[i + step * dir.delta]! - heights[i]!) * dir.scale) / step);
          }
          blocked += (peak * peak) / (1 + peak * peak);
        }
      }
      orm[3 * i] = byte(1 - blocked / 8);
    }

  function save(name: string, data: Buffer, channels: 1 | 3, bits: 8 | 16 = 8) {
    const png = new PNG({ width: w, height: h });
    png.data = data;
    const colorType = channels === 3 ? 2 : 0;
    writeFileSync(
      join(folder, name + ".png"),
      PNG.sync.write(png, {
        colorType,
        inputColorType: colorType,
        bitDepth: bits,
        deflateLevel: 6,
      })
    );
  }
  if (physical.has(id)) save("basecolor", base, 3);
  save("normal", normal, 3);
  save("orm", orm, 3);
  save("height", Buffer.from(depth.buffer), 1, 16);
  if ("mask" in recipe) save(recipe.mask, mask, 1);
  console.log(id, w, h);
  return { ...recipe, width: w, height: h, sourceColor: !physical.has(id) };
}

const manifest = Object.fromEntries((Object.keys(recipes) as Id[]).map((id) => [id, bake(id)]));
writeFileSync(join(output, "materials.json"), JSON.stringify(manifest, null, 2) + "\n");
