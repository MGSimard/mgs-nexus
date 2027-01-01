// A courtyard with one object for every texture in src/world/textures, each built the way its concept art uses it.
import {
  type Mesh,
  type V3,
  fbm,
  hard,
  hash,
  loft,
  noise,
  skin,
  smooth,
  together,
  turned,
} from "../../engine/shape.ts";
import {
  boulder,
  box as block,
  carve,
  cut,
  flakes,
  join,
  lathe,
  post,
  slab as prism,
  type Solid,
  weathered,
} from "../../engine/solid.ts";
import { type Material, type State, type Thing, shape } from "../../engine/world.ts";
import type { Study } from "../textures/studies.ts";
import { type Bay, bay } from "./fixtures.ts";

interface Finish extends Pick<Material, "wet" | "volume"> {
  /** Metres across and up the whole image on this object. */
  size: [number, number];
  wrap?: boolean;
  /** Shown until the images have loaded. */
  color: V3;
  metal?: number;
}
export const finish: Record<Study, Finish> = {
  "mended-weave": { size: [0.62, 0.62], color: [0.17, 0.15, 0.13] },
  "workshop-binding": { size: [0.36, 0.36], color: [0.018, 0.017, 0.017] },
  "thread-door": { size: [1, 2], color: [0.11, 0.09, 0.08] },
  "banded-mineral": { size: [0.34, 0.34], color: [0.42, 0.38, 0.33] },
  "resonance-bronze": { size: [0.48, 0.48], color: [0.62, 0.33, 0.14], metal: 1 },
  "shuttle-webbing": { size: [0.56, 0.56], color: [0.018, 0.019, 0.02] },
  "rain-trails": { size: [0.86, 1.2], color: [0.02, 0.025, 0.03], volume: { ior: 1.49, absorption: [0.9, 0.5, 0.4] } },
  "threshold-drain": { size: [0.92, 0.307], color: [0.2, 0.18, 0.17], metal: 1 },
  "court-screen": { size: [1, 2], color: [0.2, 0.18, 0.16], metal: 1 },
  "spring-terrace": { size: [0.9, 0.9], color: [0.56, 0.54, 0.5] },
  "dry-basin": { size: [1.5, 1.5], color: [0.4, 0.39, 0.37], wrap: true },
  "ash-ice": { size: [1.4, 1.4], color: [0.3, 0.36, 0.4], wrap: true, wet: 0.9 },
  "split-basalt": { size: [1.7, 1.7], color: [0.035, 0.037, 0.04], wrap: true },
  "honed-basalt": { size: [1.5, 1.5], color: [0.05, 0.045, 0.04], wrap: true, wet: 0.8 },
  "brushed-alloy": { size: [0.5, 0.5], color: [0.5, 0.54, 0.6], metal: 1 },
  "salt-crust": { size: [1, 1], color: [0.1, 0.1, 0.1], wrap: true },
};

// ---------- home and workshop ----------
/** A cloth that lies on a table and hangs over its front edge, which is at 0,0,0. */
function cloth(width: number, flat: number, hang: number): Mesh {
  const bend = 0.03,
    arc = (bend * Math.PI) / 2,
    length = hang + arc + flat;
  const at = (s: number, x0: number): V3 => {
    const x = x0 + 0.009 * fbm(s * 9, x0 > 0 ? 5 : 1, 0);
    if (s < hang) {
      const down = hang - s,
        k = smooth(0, 0.24, down);
      const fold = 1 + Math.cos(2 * Math.PI * (x0 / 0.19 + 0.12 * Math.sin(down * 7 + 1)));
      return [x * (1 - 0.08 * k), -bend - 0.004 - 0.026 * k * fold, -bend - down];
    }
    const a = (s - hang) / bend;
    if (s < hang + arc) return [x, -0.004 - bend * Math.cos(a), 0.004 - bend * (1 - Math.sin(a))];
    const d = s - hang - arc;
    return [
      x + 0.12 * d,
      d - 0.004,
      0.004 + 0.075 * smooth(0, 0.14, d) * Math.max(0, 0.1 + fbm(x0 * 5 + d * 2 + 3, d * 5, 1, 3)),
    ];
  };
  // The red repair is a little right of the image's middle.
  const sheet = skin(
    Array.from({ length: 161 }, (_, j) =>
      Array.from({ length: 91 }, (_, i) => at((j / 160) * length, (i / 90 - 0.5) * width))
    ),
    (j, i) => [(i / 90 - 0.5) * width + 0.128, (j / 160) * length - hang / 2],
    { thick: 0.003 }
  );
  const fringe = Array.from({ length: 74 }, (_, n) => {
    const x0 = ((n + 0.5) / 74 - 0.5) * width,
      top = at(0, x0),
      long = 0.045 + 0.04 * hash(n, 3),
      lean = (hash(n, 4) - 0.5) * 0.03,
      out = (hash(n, 5) - 0.5) * 0.02;
    return skin(
      Array.from({ length: 7 }, (_, j) =>
        Array.from({ length: 6 }, (_, i) => {
          const t = 1 - j / 6,
            a = (i / 5) * 2 * Math.PI,
            r = 0.0016 * (1 - 0.4 * t);
          return [
            top[0] + lean * t * t + r * Math.cos(a),
            top[1] + 0.0015 + out * t + r * Math.sin(a),
            top[2] - long * t + 0.002,
          ] as V3;
        })
      ),
      (j, i) => [x0 + 0.128 + i * 0.001, j * 0.006 - hang / 2],
      { round: true }
    );
  });
  return together(sheet, ...fringe);
}

/** A padded roll lying along x, standing on z = 0. `front` is how far above the image's middle its front lies, which picks the band of stitching. */
function pad(length: number, depth: number, height: number, soft: number, front: number): Mesh {
  const many = 72,
    flat = (v: number) => Math.sign(v) * Math.abs(v) ** 0.42;
  const section = Array.from({ length: many + 1 }, (_, i) => {
    const a = (i / many - 0.25) * 2 * Math.PI;
    return [(depth / 2) * flat(Math.cos(a)), (height / 2) * flat(Math.sin(a))] as const;
  });
  const run = [0];
  for (let i = 1; i <= many; i++)
    run.push(run[i - 1]! + Math.hypot(section[i]![0] - section[i - 1]![0], section[i]![1] - section[i - 1]![1]));
  const middle = run[Math.round(many * 0.75)]!,
    xs = Array.from({ length: 65 }, (_, j) => {
      const t = j / 32 - 1;
      return (length / 2) * Math.sin((t * Math.PI) / 2) * (1 - 0.12 * (1 - Math.abs(t)));
    });
  const rows = xs.map((x) => {
    const end = Math.max(0, (Math.abs(x) - length / 2 + soft) / soft),
      tall = Math.sqrt(Math.max(1e-5, 1 - end * end)),
      deep = 1 - 0.05 * end * end,
      sag = 1 - 0.05 * noise(x * 9, 4, 1);
    return section.map(([y, z]): V3 => [x, y * deep, height / 2 + z * tall * sag]);
  });
  return skin(rows, (j, i) => [xs[j]!, front + middle - run[i]!], { round: true });
}

/** A polished mineral leaf standing on its tip, with the bands running along it. */
function leaf(width: number, height: number, depth: number, bow: number): Mesh {
  const rows = Array.from({ length: 61 }, (_, j) => {
    const t = j / 60,
      body = Math.max(0.004, Math.sin(Math.PI * t) ** 0.72),
      edge = 1 + 0.045 * Math.sin(t * 34 + 1) + 0.02 * Math.sin(t * 61);
    return Array.from({ length: 49 }, (_, i): V3 => {
      const a = (i / 48) * 2 * Math.PI;
      return [
        (width / 2) * body * edge * Math.cos(a),
        (depth / 2) * Math.sqrt(body) * Math.sin(a) + bow * (t - 0.5) ** 2,
        height * t,
      ];
    });
  });
  return skin(rows, (j, i) => [rows[j]![i]![2] - height / 2, rows[j]![i]![0]], { round: true });
}

function home(b: Bay, own: (id: Study) => string) {
  const { slab, put } = b;
  slab("opening", "black", [-1.16, 1.0, 1.2], [0.98, 0.06, 2.16]);
  slab("jamb", own("honed-basalt"), [-0.63, 0.84, 1.24], [0.16, 0.36, 2.24], 0.012);
  slab("lintel", own("honed-basalt"), [-1.3, 0.84, 2.5], [1.5, 0.36, 0.28], 0.012);
  slab("rail", "steel", [-1.34, 0.63, 2.27], [1.52, 0.022, 0.05], 0.004);
  slab("door.leaf", own("thread-door"), [-1.5, 0.69, 1.15], [1, 0.05, 2], 0.004);
  for (const side of [-1, 1]) {
    slab("door.strap" + side, "steel", [-1.5 + side * 0.34, 0.655, 2.18], [0.05, 0.014, 0.2], 0.003);
    put(
      "door.wheel" + side,
      "steel",
      [-1.5 + side * 0.34, 0.64, 2.3],
      shape(
        turned,
        [
          [0.032, -0.012],
          [0.036, -0.008],
          [0.036, 0.008],
          [0.032, 0.012],
        ],
        32
      ),
      [90, 0, 0]
    );
  }
  slab("door.grip", "alloy", [-1.07, 0.655, 1.12], [0.022, 0.03, 0.3], 0.006);

  slab("bench", own("honed-basalt"), [0.82, 0.3, 0.8], [2.66, 1.1, 0.09], 0.012);
  slab("bench.foot", "graphite", [0.82, 0.42, 0.43], [2.34, 0.74, 0.65], 0.03);
  put("cloth", own("mended-weave"), [0.02, -0.25, 0.845], shape(cloth, 0.62, 0.58, 0.4), [0, 0, 0]);

  const bound = own("workshop-binding"),
    x = 1.02,
    z = 0.845;
  put("case.base", bound, [x, 0.08, z], shape(pad, 0.8, 0.32, 0.07, 0.035, 0.112));
  put("case.front", bound, [x, -0.055, z + 0.05], shape(pad, 0.6, 0.07, 0.055, 0.03, 0.112));
  put("case.back", bound, [x, 0.215, z + 0.05], shape(pad, 0.6, 0.07, 0.055, 0.03, 0.112));
  put("case.flap", bound, [x - 0.31, 0.08, z + 0.05], shape(pad, 0.2, 0.345, 0.075, 0.035, 0.05), [0, -5, 0]);
  put("case.end", bound, [x + 0.33, 0.08, z + 0.045], shape(pad, 0.14, 0.33, 0.05, 0.03, 0.05));
  for (let i = 0; i < 9; i++)
    put(
      "case.leaf." + i,
      own("banded-mineral"),
      [x - 0.17 + i * 0.049, 0.08 + 0.006 * (hash(i, 8) - 0.5), z + 0.052],
      shape(leaf, 0.078, 0.17 + 0.02 * hash(i, 9), 0.011, 0.05),
      [-8 + 6 * hash(i, 6), 12 + 5 * hash(i, 7), 24]
    );

  slab("leaf.stand", own("honed-basalt"), [1.84, 0.2, 0.87], [0.24, 0.15, 0.05], 0.008);
  put("leaf.large", own("banded-mineral"), [1.84, 0.2, 0.865], shape(leaf, 0.25, 0.52, 0.03, 0.1), [-4, 0, -12]);
}

// ---------- transit and instruments ----------
/** Webbing slung between two rails that run along x. Points are y and z from the floor below the seat's middle. */
function sling(width: number, front: [number, number], back: [number, number], r: number): Mesh {
  const path: [number, number][] = [],
    turn = (c: [number, number], from: number, to: number) => {
      for (let k = 0; k <= 16; k++) {
        const a = ((from + ((to - from) * k) / 16) * Math.PI) / 180;
        path.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]);
      }
    };
  turn(front, 330, 90);
  const a = path.at(-1)!,
    d: [number, number] = [back[0] - r, back[1]],
    b = [a[0] + 0.2, a[1] - 0.03],
    c = [d[0] - 0.09, d[1] - 0.55],
    first = path.length;
  for (let k = 1; k < 64; k++) {
    const t = k / 64,
      u = 1 - t;
    path.push(
      [0, 1].map((i) => u * u * u * a[i]! + 3 * u * u * t * b[i]! + 3 * u * t * t * c[i]! + t * t * t * d[i]!) as [
        number,
        number,
      ]
    );
  }
  const last = path.length;
  turn(back, 180, -60);
  const run = [0];
  for (let j = 1; j < path.length; j++)
    run.push(run[j - 1]! + Math.hypot(path[j]![0] - path[j - 1]![0], path[j]![1] - path[j - 1]![1]));
  const rows = path.map(([y, z], j) => {
    const sag = 0.045 * Math.sin(Math.PI * Math.min(1, Math.max(0, (j - first) / (last - first))));
    return Array.from({ length: 49 }, (_, i): V3 => {
      const q = i / 24 - 1;
      return [(q * width) / 2, y + sag * 0.5 * (1 - q * q), z - sag * (1 - q * q)];
    });
  });
  return skin(rows, (j, i) => [(i / 48 - 0.5) * width, run[j]! - 0.3], { thick: 0.007 });
}
/** A flat plate from an outline of x and z or y and z, `thick` along the axis left over. */
const plate = (points: [number, number][], thick: number): Mesh =>
  hard(loft([-thick / 2, thick / 2].map((x) => points.map(([y, z]): V3 => [x, y, z]))));

/** A shallow bronze dish seen from above, with the image laid flat across it. */
function dish(r: number): Mesh {
  const edge: [number, number][] = [
    [0.001, -0.022],
    [0.86, -0.02],
    [0.95, -0.014],
    [0.992, -0.006],
    [1, 0],
    [0.994, 0.005],
    [0.975, 0.0075],
    [0.94, 0.006],
    [0.8, 0.002],
    [0.5, -0.002],
    [0.001, -0.003],
  ];
  const rows = edge.map(([k, z]) =>
    Array.from({ length: 97 }, (_, i): V3 => {
      const a = (i / 96) * 2 * Math.PI;
      return [r * k * Math.cos(a), r * k * Math.sin(a), z];
    })
  );
  return skin(rows, (j, i) => [rows[j]![i]![0], rows[j]![i]![1]], { round: true });
}
/** A machined round part standing on z, sharp at every corner of its outline. The brushing runs around it. */
function lathed(outline: [radius: number, height: number][], size: number, turns: number): Mesh {
  let run = 0;
  return together(
    ...outline.slice(1).map((to, n) => {
      const from = outline[n]!,
        start = run;
      run += Math.hypot(to[0] - from[0], to[1] - from[1]);
      // The image is mirrored past its edge, so a whole number of pairs meets itself.
      return skin(
        [from, to].map(([r, z]) =>
          Array.from({ length: 129 }, (_, i): V3 => {
            const a = (i / 128) * 2 * Math.PI;
            return [r * Math.cos(a), r * Math.sin(a), z];
          })
        ),
        (j, i) => [(i / 128) * 2 * size * turns, j ? run : start],
        { round: true }
      );
    })
  );
}

function transit(b: Bay, own: (id: Study) => string) {
  const { slab, put, lamp } = b,
    x = -1.36,
    floor = 0.12;
  for (const side of [-1, 1]) {
    put(
      "seat.side" + side,
      own("honed-basalt"),
      [x + side * 0.69, 0.2, floor],
      shape(
        plate,
        [
          [-0.5, 0],
          [0.42, 0],
          [0.56, 1.1],
          [0.46, 1.2],
          [-0.56, 0.6],
        ],
        0.12
      )
    );
    for (const [name, y, z] of [
      ["front", -0.42, 0.46],
      ["back", 0.42, 1.04],
    ] as const)
      put(
        "seat." + name + side,
        "steel",
        [x + side * 0.625, 0.2 + y, floor + z],
        shape(
          turned,
          [
            [0.041, -0.008],
            [0.041, 0.008],
          ],
          32
        ),
        [0, 90, 0]
      );
  }
  for (const [name, y, z] of [
    ["front", -0.42, 0.46],
    ["back", 0.42, 1.04],
  ] as const)
    put(
      "seat.rail." + name,
      "steel",
      [x, 0.2 + y, floor + z],
      shape(
        turned,
        [
          [0.026, -0.64],
          [0.026, 0.64],
        ],
        32
      ),
      [0, 90, 0]
    );
  put("seat.sling", own("shuttle-webbing"), [x, 0.2, floor], shape(sling, 1.2, [-0.42, 0.46], [0.42, 1.04], 0.034));

  const w = 0.02,
    mid = 1.24;
  slab("window.sill", own("honed-basalt"), [w, 0.3, 0.34], [1.16, 0.46, 0.44], 0.014);
  for (const side of [-1, 1]) {
    slab("window.post" + side, "graphite", [w + side * 0.475, 0.3, mid], [0.1, 0.16, 1.4], 0.014);
    slab("window.bar" + side, "graphite", [w, 0.3, mid + side * 0.65], [1.05, 0.16, 0.1], 0.014);
  }
  slab("window.pane", own("rain-trails"), [w, 0.3, mid], [0.86, 0.012, 1.2]);
  // Towers in the rain, seen through the glass. Nothing in the box is lit from this side, and black keeps the grain out of it.
  for (const side of [-1, 1]) {
    slab("window.hood" + side, "black", [w + side * 0.51, 0.52, mid], [0.03, 0.3, 1.4]);
    slab("window.cap" + side, "black", [w, 0.52, mid + side * 0.685], [1.05, 0.3, 0.03]);
  }
  lamp("window.sky", "rim", "duskLight", [w, 0.66, mid], [1.05, 0.02, 1.4]);
  for (const [i, [at, wide, top]] of (
    [
      [-0.5, 0.3, 0.28],
      [-0.2, 0.2, 0.62],
      [0.1, 0.16, 0.42],
      [0.44, 0.34, 0.74],
    ] as const
  ).entries())
    put(
      "window.tower." + i,
      "black",
      [w + at * 0.9, 0.58 - 0.05 * (i % 2), 0.56],
      shape(
        plate,
        [
          [-wide / 2, 0],
          [wide / 2, 0],
          [wide * 0.36, top + 0.5],
          [-wide * 0.12, top + 0.62],
          [-wide * 0.42, top + 0.46],
        ],
        0.05
      ),
      [0, 0, 90]
    );

  const p = 1.02;
  for (const side of [-1, 1]) {
    slab("plate.long" + side, own("honed-basalt"), [p, 0.12 + side * 0.27, 0.42], [0.62, 0.08, 0.6], 0.01);
    slab("plate.short" + side, own("honed-basalt"), [p + side * 0.27, 0.12, 0.42], [0.08, 0.46, 0.6], 0.01);
  }
  slab("plate.water", "water", [p, 0.12, 0.6], [0.47, 0.47, 0.06]);
  for (const [name, dx, y, z, r, tilt] of [
    ["large", 0.03, 0.22, 1.06, 0.23, 15],
    ["small", -0.09, -0.06, 0.87, 0.16, 9],
  ] as const) {
    put("plate." + name, own("resonance-bronze"), [p + dx, y, z], shape(dish, r), [tilt, 0, 0]);
    for (let i = 0; i < 6; i++) {
      const at = (i - 2.5) * r * 0.2,
        drop = z - 0.61;
      put(
        "plate.tine." + name + i,
        "alloy",
        [p + dx + at, y + 0.02 * (i % 2), z - 0.018 - drop / 2],
        shape(
          turned,
          [
            [0.004, -drop / 2],
            [0.006, drop / 2],
          ],
          16
        )
      );
    }
  }

  const d = 1.79,
    hub = 1.42;
  slab("dial.foot", own("honed-basalt"), [d, 0.46, 0.52], [0.56, 0.46, 0.82], 0.02);
  slab("dial.housing", "graphite", [d, 0.46, hub], [0.8, 0.3, 0.84], 0.05);
  put(
    "dial.face",
    own("brushed-alloy"),
    [d, 0.31, hub],
    shape(
      lathed,
      [
        [0.365, 0],
        [0.365, 0.05],
        [0.352, 0.063],
        [0.3, 0.063],
        [0.294, 0.036],
        [0.236, 0.036],
        [0.23, 0.068],
        [0.152, 0.084],
        [0.146, 0.058],
        [0.074, 0.058],
        [0.068, 0.11],
        [0.058, 0.12],
        [0.0005, 0.12],
      ],
      0.5,
      2
    ),
    [90, 0, 0]
  );
  for (let i = 0; i < 72; i++) {
    const a = i * 5,
      s = Math.sin((a * Math.PI) / 180),
      c = Math.cos((a * Math.PI) / 180),
      long = i % 6 ? 0.014 : 0.028,
      r = 0.334 - long / 2;
    slab(
      "dial.tick." + i,
      i % 18 ? "graphite" : "vermilion",
      [d + r * s, 0.2467, hub + r * c],
      [i % 6 ? 0.0022 : 0.004, 0.0012, long],
      0,
      [0, a, 0]
    );
  }
  slab("dial.needle", "vermilion", [d + 0.097, 0.225, hub + 0.097], [0.007, 0.004, 0.14], 0, [0, 45, 0]);
}

// ---------- streets and courts ----------
/** A mooring post, worn where ropes have run. */
function bollard(): Mesh {
  const plain = lathe([
    [0, 0],
    [0.27, 0],
    [0.262, 0.09],
    [0.2, 0.2],
    [0.168, 0.36],
    [0.16, 0.58],
    [0.2, 0.7],
    [0.236, 0.8],
    [0.226, 0.9],
    [0.16, 0.98],
    [0, 1],
  ]);
  const rope = (z: number, x: number): ReturnType<typeof post> => post([x, -0.3, z], [x, 0.3, z + 0.05], 0.03);
  const worn = weathered(
    flakes(cut(cut(plain, rope(0.44, 0.175)), rope(0.4, -0.18)), 0.12, 0.014, { stretch: 1.5, seed: 4 }),
    0.16,
    0.05
  );
  return carve(worn, { from: [-0.3, -0.3, -0.02], to: [0.3, 0.3, 1.03], cell: 0.01, plain });
}
function street(b: Bay, own: (id: Study) => string) {
  const { slab, put, lamp } = b;
  slab("screen.socket", own("honed-basalt"), [-1.5, 0.2, 0.19], [1.2, 0.42, 0.16], 0.014);
  slab("screen.grille", own("court-screen"), [-1.5, 0.2, 1.265], [1, 0.026, 2]);
  // Tiny, or the shadow of the ribs blurs away before it reaches the wall.
  lamp("screen.lamp", "beam", "emberLight", [-2.06, -0.7, 0.24], [0.012, 0.012, 0.012]);
  slab("screen.kerb", own("honed-basalt"), [-2.02, -0.81, 0.215], [0.34, 0.08, 0.19], 0.01);

  slab("steps.low", own("honed-basalt"), [-0.2, 0.18, 0.34], [1.16, 0.66, 0.44], 0.014);
  slab("steps.high", own("honed-basalt"), [-0.02, 0.58, 0.53], [0.8, 0.54, 0.82], 0.014);

  const x = 1,
    y = -0.04,
    stone = own("honed-basalt");
  slab("drain.front", stone, [x, y - 0.245, 0.33], [1.06, 0.17, 0.42], 0.012);
  slab("drain.rear", stone, [x, y + 0.295, 0.33], [1.06, 0.27, 0.42], 0.012);
  for (const side of [-1, 1]) slab("drain.end" + side, stone, [x + side * 0.496, y, 0.33], [0.068, 0.318, 0.42], 0.004);
  slab("drain.water", "water", [x, y, 0.3], [0.93, 0.32, 0.04]);
  slab("drain.grate", own("threshold-drain"), [x, y, 0.525], [0.92, 0.022, 0.307], 0, [-90, 0, 0]);
  lamp("drain.lamp", "beam", "warmLight", [x, y + 0.14, 0.38], [0.84, 0.016, 0.016], 0.8);

  put("bollard", own("salt-crust"), [1.88, 0.2, 0.12], shape(bollard));
}

// ---------- wilderness ----------
/** A cliff split into upright sheets, tallest at the back. */
function outcrop(): Mesh {
  function column(cx: number, cy: number, radius: number, height: number, seed: number): Solid {
    const sides = 5 + (seed % 3);
    const ring = Array.from({ length: sides }, (_, i): [number, number] => {
      const a = ((i + hash(seed) + 0.16 * hash(i, seed)) * 2 * Math.PI) / sides;
      const r = radius * (0.91 + 0.15 * hash(seed, i));
      return [r * Math.cos(a), r * Math.sin(a)];
    });
    const shaft = prism(ring, 0, height + 0.16);
    const tilt = hash(seed, 4) - 0.5,
      split = height * (0.38 + 0.41 * hash(seed, 17));
    return (x, y, z, s) => {
      const u = x - cx - 0.035 * z,
        v = y - cy;
      const d = shaft(u, v, z, s);
      if (d > 0.08) return d;
      const cap = z - height + tilt * u + 0.21 * v;
      const joint = Math.abs(z - split + 0.12 * u - tilt * v);
      return Math.max(d, cap, (cap + d + 0.033) * 0.71, (d + 0.022 - joint) * 0.71);
    };
  }
  const plain = join(
    column(-0.51, 0.2, 0.265, 1.35, 2),
    column(-0.105, 0.19, 0.29, 1.91, 6),
    column(0.33, 0.21, 0.28, 1.56, 4),
    column(-0.32, -0.105, 0.235, 0.97, 1),
    column(0.09, -0.1, 0.26, 1.23, 8),
    column(0.49, -0.11, 0.235, 0.69, 5),
    column(-0.59, -0.19, 0.18, 0.48, 7)
  );
  return carve(weathered(flakes(plain, 0.14, 0.026, { along: [0.04, 0, 1], stretch: 1.8, seed: 7 }), 0.26, 0.065), {
    from: [-0.84, -0.4, -0.02],
    to: [0.84, 0.56, 2.2],
    cell: 0.014,
    plain,
  });
}
const shore = (r: number, a: number, seed: number) =>
  r *
  (1 +
    0.3 * fbm(Math.cos(a) * 1.3 + seed, Math.sin(a) * 1.3, seed, 2) +
    0.09 * fbm(Math.cos(a) * 4 + seed, Math.sin(a) * 4, seed, 2) +
    0.005 * Math.sin(a * 23 + seed * 2));
/** One travertine basin with a raised lip. */
function basin(r: number, height: number, seed: number, edge: typeof shore): Mesh {
  const wall: [inset: number, z: number][] = [
    [0.05, 0],
    [0.06, 0.2],
    [0.062, 0.4],
    [0.05, 0.58],
    [0.028, 0.74],
    [0.01, 0.87],
    [0.001, 0.94],
    [0, 0.98],
    [0.005, 1],
    [0.016, 1.005],
    [0.024, 0.99],
    [0.03, 0.9],
    [0.036, 0.8],
  ].map(([i, z]) => [i!, z! * height]);
  let run = 0;
  const along = wall.map(([i, z], j) => (j ? (run += Math.hypot(i - wall[j - 1]![0], z - wall[j - 1]![1])) : 0));
  return skin(
    wall.map(([inset, z], j) =>
      Array.from({ length: 181 }, (_, i): V3 => {
        const a = (i / 180) * 2 * Math.PI,
          drip = j < 8 ? 0.012 * noise(Math.cos(a) * r * 32, Math.sin(a) * r * 32, z * 7 + seed) : 0,
          q = edge(r, a, seed) - inset - drip;
        return [q * Math.cos(a), q * Math.sin(a) * 0.82, z];
      })
    ),
    (j, i) => [(i / 180) * 2 * 0.9 * Math.max(1, Math.round((Math.PI * r) / 0.9)), along[j]! + seed * 0.11],
    { round: true }
  );
}
/** The water in it. */
const pool = (r: number, seed: number, edge: typeof shore): Mesh =>
  skin(
    [1, 0.001].map((k) =>
      Array.from({ length: 181 }, (_, i): V3 => {
        const a = (i / 180) * 2 * Math.PI,
          q = (edge(r, a, seed) - 0.03) * k;
        return [q * Math.cos(a), q * Math.sin(a) * 0.82, 0];
      })
    ),
    () => [0, 0],
    { round: true }
  );

function flat(): Mesh {
  const plain = prism(
    Array.from({ length: 19 }, (_, i): [number, number] => {
      const a = ((i + 0.7 * hash(i, 13)) / 19) * 2 * Math.PI,
        r = 0.5 + 0.14 * (hash(i, 12) - 0.5);
      return [r * 1.06 * Math.cos(a), r * 0.9 * Math.sin(a)];
    }),
    -0.16,
    0
  );
  return carve(weathered(flakes(plain, 0.09, 0.012, { along: [1, 0, 0], stretch: 2, seed: 3 }), 0.3, 0.03), {
    from: [-0.68, -0.6, -0.18],
    to: [0.68, 0.6, 0.03],
    cell: 0.012,
    plain,
  });
}
/** The great disc that stands on the dry plain in the concept art. */
function monument(): Mesh {
  const plain = cut(post([0, -0.02, 0], [0, 0.02, 0], 0.165), block([0.075, 0.1, 0.075], [0.05, 0, 0.03]));
  return carve(plain, { from: [-0.18, -0.03, -0.18], to: [0.18, 0.03, 0.18], cell: 0.005, plain });
}
function ice(size: V3, seed: number): Mesh {
  const plain = boulder(size, seed, 13);
  return carve(weathered(plain, 0.3, 0.03), {
    from: size.map((v) => -v * 0.56) as V3,
    to: size.map((v) => v * 0.56) as V3,
    cell: 0.014,
    plain,
  });
}
function wild(b: Bay, own: (id: Study) => string) {
  const { slab, put } = b,
    rock = own("split-basalt");
  put("outcrop", rock, [-1.46, 0.32, 0.1], shape(outcrop));

  for (const [i, [x, y, r, z, height]] of (
    [
      [-0.14, 0.02, 0.56, 0.1, 0.2],
      [-0.2, 0.16, 0.43, 0.27, 0.19],
      [-0.11, 0.3, 0.3, 0.43, 0.18],
      [-0.16, 0.41, 0.17, 0.58, 0.16],
    ] as const
  ).entries()) {
    put("springs.tier." + i, own("spring-terrace"), [x, y, z], shape(basin, r, height, i + 2, shore));
    put("springs.pool." + i, "springWater", [x, y, z + height * 0.9], shape(pool, r, i + 2, shore));
  }

  slab("plain.plinth", own("honed-basalt"), [0.96, 0.3, 0.28], [0.6, 0.5, 0.36], 0.014);
  put("plain.ground", own("dry-basin"), [0.96, 0.24, 0.6], shape(flat), [13, 0, 0]);
  put("plain.disc", "graphite", [1.1, 0.36, 0.78], shape(monument), [0, 0, 24]);

  put("ice.large", own("ash-ice"), [1.88, 0.42, 0.82], shape(ice, [0.86, 0.8, 1.74], 5), [0, 7, -38]);
  put("ice.left", own("ash-ice"), [1.6, -0.18, 0.33], shape(ice, [0.44, 0.4, 0.62], 9), [0, -14, 40]);
  put("ice.right", own("ash-ice"), [2.1, -0.3, 0.24], shape(ice, [0.34, 0.36, 0.44], 2), [0, 10, 75]);
}

// ---------- the courtyard ----------
const MIDDLE: V3 = [0, -22.5, 0],
  REACH = 8;
/** Four alcoves on an arc. Angles turn left, seen from the middle. */
export const alcoves = { home: 54, transit: 18, street: -18, wild: -54 };
export type Alcove = keyof typeof alcoves;
const builders = { home, transit, street, wild };
export function alcove(things: Thing[], name: Alcove) {
  const a = (alcoves[name] * Math.PI) / 180;
  return bay(things, name, yard([]).point([-REACH * Math.sin(a), REACH * Math.cos(a), 0]), 180 + alcoves[name]);
}
/** Its own +y points away from the gallery. */
export const yard = (things: Thing[]) => bay(things, "court", MIDDLE, 180);

export function courtyard(things: Thing[], state: State) {
  const own = (id: Study) => (state.relief ? "piece." : "bare.") + id,
    stone = own("honed-basalt"),
    { slab } = yard(things);
  slab("foundation", "graphite", [0, 0, -0.44], [21, 21, 0.64]);
  for (let i = -5; i <= 5; i++)
    for (let j = -5; j <= 5; j++)
      if (Math.hypot(i, Math.max(0, j)) < 5.8)
        slab(`tile.${i}.${j}`, stone, [i * 1.75, j * 1.75, -0.06], [1.742, 1.742, 0.12], 0.007);
  for (const a of [-72, -36, 0, 36, 72]) {
    const t = (a * Math.PI) / 180;
    slab("pier." + a, stone, [-8.75 * Math.sin(t), 8.75 * Math.cos(t), 2], [0.4, 1.5, 4], 0.05, [0, 0, a]);
  }
  for (const side of [-1, 1]) slab("side" + side, stone, [side * 8.9, -3, 1.85], [0.4, 12, 3.7], 0.02);
  slab("entry", stone, [0, -9, 1.85], [18.2, 0.4, 3.7], 0.02);

  for (const name of Object.keys(alcoves) as Alcove[]) {
    const b = alcove(things, name);
    b.slab("wall", stone, [0, 1.13, 1.85], [5.7, 0.2, 3.7], 0.01);
    b.slab("floor", stone, [0, 0.05, 0.06], [4.9, 2.1, 0.12], 0.014);
    b.slab("canopy", "graphite", [0, 0, 3.66], [5.5, 2.5, 0.2], 0.02);
    b.lamp("strip", "key", "whiteLight", [0, -1.1, 3.52], [3.6, 0.2, 0.04], 5);
    b.lamp("rake", "rake", "warmLight", [-2.27, -0.2, 1.7], [0.045, 0.1, 2.2], 2);
    builders[name](b, own);
  }
}

/** Where to stand for each object, in its alcove: the eye, what it looks at, and the lens. */
export const stands: Record<
  Study,
  [alcove: Alcove, eye: V3, target: V3, lens: number, title: string, on: string, note: string]
> = {
  "mended-weave": [
    "home",
    [-0.42, -1.5, 1.42],
    [0.04, -0.16, 0.7],
    36,
    "Mended cloth",
    "cloth",
    "A mended cloth over the edge of a bench, from the home in study 36. Switch Relief off to see what the normal map adds to the stitches.",
  ],
  "thread-door": [
    "home",
    [-1.2, -2.3, 1.3],
    [-1.42, 0.7, 1.22],
    27,
    "Thread door",
    "door.leaf",
    "A sliding door from study 36. The whole image is fitted to one leaf.",
  ],
  "workshop-binding": [
    "home",
    [0.72, -0.95, 1.42],
    [1.0, 0.1, 0.9],
    42,
    "Bound case",
    "case.*",
    "An instrument case from study 45B. Each roll takes one band of the stitching.",
  ],
  "banded-mineral": [
    "home",
    [1.58, -0.85, 1.24],
    [1.83, 0.2, 1.11],
    34,
    "Mineral leaf",
    "leaf.large",
    "A polished leaf from the workshop in study 45B. Smaller ones sit in the case beside it.",
  ],
  "shuttle-webbing": [
    "transit",
    [-0.78, -1.95, 1.5],
    [-1.36, 0.12, 0.76],
    32,
    "Shuttle seat",
    "seat.sling",
    "The sling from shuttle 47. The image follows the webbing around both rails.",
  ],
  "rain-trails": [
    "transit",
    [0.26, -0.95, 1.3],
    [0.03, 0.3, 1.24],
    36,
    "Rain on glass",
    "window.pane",
    "A shuttle window from study 47. In Cinematic the drops bend the towers behind the glass.",
  ],
  "resonance-bronze": [
    "transit",
    [0.8, -0.95, 1.62],
    [1.0, 0.1, 0.94],
    40,
    "Resonance plates",
    "plate.*",
    "Two tuned plates over moving water, from the resonance plates study. The rubbed patches are smoother.",
  ],
  "brushed-alloy": [
    "transit",
    [1.42, -0.95, 1.56],
    [1.78, 0.3, 1.41],
    36,
    "Machined dial",
    "dial.*",
    "An instrument face. The brushing runs around it, so its highlights open like a fan. Solo Rake to see them alone.",
  ],
  "court-screen": [
    "street",
    [-0.85, -2.7, 1.4],
    [-1.42, 0.5, 1.22],
    27,
    "Light screen",
    "screen.grille",
    "A screen from the light court in study 46B. Solo Beam to see the shadow it throws on the wall.",
  ],
  "honed-basalt": [
    "street",
    [-0.72, -1.6, 1.3],
    [-0.12, 0.32, 0.6],
    34,
    "Cut stone steps",
    "steps.*",
    "Two blocks from the light court in study 46B, with a film of water over the honed face.",
  ],
  "threshold-drain": [
    "street",
    [0.78, -1.05, 1.42],
    [1, -0.02, 0.5],
    38,
    "Threshold drain",
    "drain.grate",
    "A drain from street study 28. Water and a lamp lie under the slots.",
  ],
  "salt-crust": [
    "street",
    [1.6, -1.25, 1.1],
    [1.87, 0.2, 0.68],
    32,
    "Mooring post",
    "bollard",
    "A post crusted with salt. The image comes from three sides and blends where they meet.",
  ],
  "split-basalt": [
    "wild",
    [-1.1, -2.4, 1.5],
    [-1.45, 0.3, 1.1],
    24,
    "Basalt outcrop",
    "outcrop",
    "Broken columns. Look for scattered pits and mineral flecks across the weathered faces.",
  ],
  "spring-terrace": [
    "wild",
    [-0.4, -1.55, 1.45],
    [-0.15, 0.16, 0.44],
    34,
    "Spring terraces",
    "springs.*",
    "The mineral basins of study 61 at model size. The layers follow each basin's edge.",
  ],
  "dry-basin": [
    "wild",
    [0.66, -1.05, 1.5],
    [0.97, 0.24, 0.62],
    34,
    "Dry plain",
    "plain.*",
    "The cracked plain and its great disc, from world study 13, at model size.",
  ],
  "ash-ice": [
    "wild",
    [1.42, -1.9, 1.35],
    [1.82, 0.2, 0.86],
    32,
    "Ash ice",
    "ice.*",
    "Glacier ice from the refuge in study 63, under a clear film. The ash bands stay in the colour.",
  ],
};
