import { type V3, ball, box, hard, hash, loft, turned } from "../../engine/shape.ts";
import { box as block, carve, flakes, stones, weathered } from "../../engine/solid.ts";
import { type Shape, type State, type Thing, shape } from "../../engine/world.ts";
import { type Sample, studySize } from "../textures/studies.ts";

function chamfer(size: V3, cut: number) {
  const [w, d, h] = size;
  const plain = hard(box(size));
  if (!cut) return plain;
  const ring = (z: number, inset: number): V3[] => {
    const x = w / 2 - inset,
      y = d / 2 - inset,
      b = cut - inset * 0.75;
    return [
      [-x + b, -y, z],
      [x - b, -y, z],
      [x, -y + b, z],
      [x, y - b, z],
      [x - b, y, z],
      [-x + b, y, z],
      [-x, y - b, z],
      [-x, -y + b, z],
    ];
  };
  return {
    ...hard(loft([ring(-h / 2, cut), ring(-h / 2 + cut, 0), ring(h / 2 - cut, 0), ring(h / 2, cut)])),
    block: plain,
  };
}

function sample(worn: boolean, fluted: boolean) {
  const plain = block([1.12, 0.72, 1.5]);
  const cut = stones(plain, {
    across: [1, 0, 0],
    up: [0, 0, 1],
    width: 0.76,
    height: 0.49,
    deep: 0.045,
    joint: 0.014,
    uneven: 0.006,
    chip: worn ? 0.055 : 0,
    seed: 9,
  });
  const face = worn
    ? weathered(flakes(cut, 0.085, 0.013, { along: [0.25, 0, 1], stretch: 3, seed: 5 }), 0.13, 0.035)
    : cut;
  const grooves: typeof face = (x, y, z, cell) => {
    const depth = 0.008 * (1 + Math.cos((2 * Math.PI * (x - 0.15 * z)) / 0.09));
    return face(x, y, z, cell) + depth * Math.min(1, Math.max(0, (0.03 - cell) / 0.016));
  };
  return carve(fluted ? grooves : face, {
    from: [-0.6, -0.4, -0.79],
    to: [0.6, 0.4, 0.79],
    cell: 0.012,
    steep: fluted ? 2 : undefined,
    plain,
  });
}

function blade(width: number, depth: number, height: number, lean: number) {
  const ring = (z: number, offset: number, k: number): V3[] =>
    [
      [-0.5, -0.12],
      [-0.18, -0.5],
      [0.5, -0.28],
      [0.42, 0.37],
      [-0.32, 0.5],
    ].map(([x, y]) => [width * (offset + x * k), depth * y * k, z]);
  return hard(loft([ring(-0.65, 0, 1), ring(height * 0.68, lean * 0.42, 0.8), ring(height, lean, 0.25)]));
}

// A bay faces along its own +y. Place its lamps, samples and cameras in the same coordinates.
export function bay(things: Thing[], name: string, origin: V3, yaw: number) {
  const c = Math.cos((yaw * Math.PI) / 180),
    s = Math.sin((yaw * Math.PI) / 180);
  const point = ([x, y, z]: V3): V3 => [origin[0] + c * x - s * y, origin[1] + s * x + c * y, origin[2] + z];
  function put(
    id: string,
    material: string,
    at: V3,
    form: Shape,
    turn: V3 = [0, 0, 0],
    light?: string,
    power?: number
  ) {
    things.push({
      id: name + "." + id,
      material,
      at: point(at),
      shape: form,
      turn: [turn[0], turn[1], yaw + turn[2]],
      light,
      power,
    });
  }
  const slab = (id: string, material: string, at: V3, size: V3, cut = 0, turn?: V3) =>
    put(id, material, at, shape(chamfer, size, cut), turn);
  const lamp = (id: string, group: string, material: string, at: V3, size: V3, power = 1) =>
    put(id, material, at, shape(chamfer, size, 0), undefined, group, power);
  const orb = (id: string, material: string, at: V3, r: number) => put(id, material, at, shape(ball, r, 64));
  return { point, yaw, put, slab, lamp, orb };
}
export type Bay = ReturnType<typeof bay>;

export function bench({ slab }: Bay) {
  slab("base", "graphite", [0, 0, 0.29], [4.56, 1.68, 0.58], 0.045);
  slab("table", "grey", [0, 0, 0.62], [4.62, 1.74, 0.08], 0.012);
  slab("back", "graphite", [0, 0.89, 1.99], [4.66, 0.15, 2.9], 0.024);
  for (const side of [-1, 1]) slab("rib" + side, "steel", [side * 2.28, 0.29, 2.06], [0.1, 1.1, 2.84], 0.015);
}

export const finishes = [0.06, 0.18, 0.32, 0.52, 0.82];
export function finishesBay({ slab, lamp, orb }: Bay, state: State) {
  slab("shelf", "grey", [0, 0.14, 1.6], [4.43, 1.16, 0.07], 0.008);
  for (const [i, rough] of finishes.entries()) {
    const x = (i - 2) * 0.84;
    orb("metal." + rough, (state.brushed ? "brushed" : "metal") + i, [x, 0, 1.01], 0.35);
    orb("base." + rough, "base" + i, [x, 0, 1.985], 0.35);
  }
  lamp("softbox", "key", "whiteLight", [0, -1.52, 3.42], [3.75, 0.62, 0.06], 1.6);
}

export function weatherBay({ slab, lamp, put }: Bay, state: State) {
  const dry = state.relief ? "stone" : "flatStone";
  const damp = (!state.wet ? dry : state.relief ? "wetStone" : "flatWetStone") + (state.salt ? "1.14" : "");
  if (state.study) {
    const [width, height] = studySize(state.study as Sample);
    slab("control", (state.relief ? "study." : "flat.") + state.study, [-1.42, -0.355, 1.41], [width, 0.01, height]);
    slab("stand", "graphite", [-1.42, -0.3, 1.035], [0.08, 0.1, 0.75]);
  } else slab("control", dry, [-1.42, 0, 1.41], [1.12, 0.72, 1.5]);
  put("cut", dry, [0, 0, 1.41], shape(sample, false, false));
  put("exposed", damp, [1.42, 0, 1.41], shape(sample, !!state.wear, !!state.flutes));
  slab("sill", damp, [1.42, -0.6, 0.7], [1.2, 0.44, 0.08], 0.009);
  lamp("strip", "rake", "warmLight", [-2.14, -0.98, 1.73], [0.07, 0.14, 1.94], 2);
}

export function machineBay({ put, slab, lamp }: Bay, state: State) {
  const widths = [0, 0.004, 0.024];
  for (const [i, width] of widths.entries()) {
    const x = (i - 1) * 1.32,
      b = state.bevels ? width : 0;
    slab("panel." + i, "panel" + Number(!!state.normals) + Number(!!state.decals), [x, 0, 1.51], [1.3, 0.38, 1.7], b);
    slab("foot." + i, "alloy", [x, -0.27, 0.8], [1.3, 0.16, 0.28], b);
    put(
      "collar." + i,
      "graphite",
      [x, -0.19, 1.61],
      shape(
        turned,
        [
          [0.4, -0.01],
          [0.4, 0.055],
          [0.37, 0.08],
        ],
        64
      ),
      [90, 0, 0]
    );
    put(
      "dial." + i,
      "alloy",
      [x, -0.27, 1.61],
      shape(
        turned,
        [
          [0.317, 0],
          [0.317, 0.045],
          [0.306, 0.055],
        ],
        64
      ),
      [90, 0, 0]
    );
    if (!state.inlays && !state.decals) continue;
    if (!state.decals)
      for (let j = -6; j <= 6; j++) {
        const a = (j * 13 * Math.PI) / 180;
        slab(
          "tick." + i + "." + j,
          j ? "enamel" : "vermilion",
          [x + 0.456 * Math.sin(a), -0.191, 1.61 + 0.456 * Math.cos(a)],
          [0.012, 0.002, j % 3 ? 0.035 : 0.085],
          0,
          [0, j * 13, 0]
        );
      }
    slab("index." + i, "vermilion", [x, -0.326, 1.79], [0.024, 0.002, 0.21]);
  }
  lamp("bar", "rake", "whiteLight", [0, -0.68, 3.13], [4.1, 0.12, 0.08], 1.3);
}

export function bounceBay({ slab, lamp, orb }: Bay, state: State) {
  slab("lining", "chalk", [0, 0.745, 1.72], [3.92, 0.12, 2.12]);
  slab("floor", "chalk", [0, -0.08, 0.68], [3.92, 1.52, 0.04]);
  for (const side of [-1, 1])
    slab(
      "wall" + side,
      state.colour ? (side < 0 ? "vermilion" : "teal") : "chalk",
      [side * 1.96, -0.08, 1.72],
      [0.12, 1.53, 2.12]
    );
  slab("hood", "graphite", [0, -0.08, 2.82], [4.04, 1.54, 0.11]);
  lamp("ceiling", "box", "whiteLight", [0, -0.15, 2.725], [1.3, 0.67, 0.06], 0.8);
  slab("block", "chalk", [-1.16, -0.02, 1.27], [0.87, 0.82, 1.14], 0.012, [0, 0, -19]);
  for (const [i, gap] of [0, 0.025, 0.12].entries()) orb("gap." + i, "chalk", [-0.28 + i * 0.8, -0.2, 1 + gap], 0.3);
}

export const reflectance = [0.015, 0.04, 0.09, 0.18, 0.36, 0.6, 0.88];
export function filmBay({ slab, lamp }: Bay) {
  slab("mask", "black", [0, 0.16, 1.77], [4.4, 0.09, 2.22]);
  for (const i of [0, 1, 2, 3, 4]) {
    const x = (i - 2) * 0.78,
      power = 4 ** (i - 2);
    lamp("white." + i, "points", "whiteLight", [x, 0.084, 2.37], [0.076, 0.05, 0.076], power);
    lamp("red." + i, "points", "redLight", [x, 0.084, 1.95], [0.076, 0.05, 0.076], power);
    slab("divider." + i, "black", [x, 0.03, 2.16], [0.43, 0.17, 0.022]);
  }
  for (let i = 0; i < reflectance.length; i++)
    slab("card." + i, "card" + i, [(i - 3) * 0.55, -0.12, 1.17], [0.52, 0.075, 0.53]);
  lamp("wash", "key", "whiteLight", [0, -1.42, 2.93], [3.85, 0.28, 0.04], 0.44);
}

export function transmissionBay({ slab, lamp, orb }: Bay, state: State) {
  lamp("window", "rim", "whiteLight", [0, 0.66, 1.75], [3.94, 0.06, 1.95], 0.54);
  if (state.slats)
    for (let i = -9; i <= 9; i++) slab("slat." + i, "black", [i * 0.206, 0.46, 1.75], [0.078, 0.19, 2.08]);
  for (const [i, depth] of [0.02, 0.08, 0.24].entries())
    slab("wedge." + i, state.scatter ? "jade" : "mineral", [-1.46 + i * 0.53, -0.13, 1.38], [0.35, depth, 1.44], 0.005);
  slab("receiver", "chalk", [0.5, -0.14, 0.675], [1.22, 1.34, 0.03], 0.006);
  orb("lens", state.glass ? "glass" : "mineral", [0.55, -0.05, 1.34], 0.31);
  lamp("projector", "beam", "whiteLight", [0.82, 0.09, 3.25], [0.32, 0.32, 0.045], 4);
  orb("mirror", "metal0", [1.51, -0.31, 1.03], 0.37);
}

export function coast({ slab, put, lamp }: Bay, state: State) {
  slab("sea", "water", [0, 700, -0.22], [2600, 1440, 0.08]);
  const surface = (state.wet ? "wetStone" : "stone") + (state.salt ? "0.03" : "");
  for (let n = 0; n < 4; n++)
    slab("step." + n, surface, [-2.4, 3.31 + 0.62 * n, -0.38 - 0.05 * n], [3.75, 0.62, 0.72], 0.018);
  slab("ledge", surface, [3.3, 4.3, -0.35], [3.1, 2.6, 0.8], 0.025);
  if (state.debris)
    for (let i = 0; i < 34; i++) {
      const r = 0.05 + hash(i, 23) ** 3 * 0.29;
      put(
        "fragment." + i,
        "stone",
        [2.05 + hash(i, 17) * 2.57, 3.26 + hash(i, 19) * 2.02, 0.05],
        shape(blade, r, r * 0.74, r * 0.55, 0.28),
        [0, 0, hash(i, 22) * 360]
      );
    }
  for (const [i, distance] of [12, 24, 48, 96].entries()) {
    const x = [-4.2, 5.6, -6.6, 5][i]!,
      height = [3.4, 6, 10, 17][i]!;
    put("fin." + distance, "stone", [x, distance, 0], shape(blade, height * 0.49, height * 0.44, height, 0.27));
    put(
      "spur." + distance,
      "stone",
      [x - height * 0.29, distance - 0.57, 0],
      shape(blade, height * 0.26, height * 0.5, height * 0.61, 0.7)
    );
    slab("band." + distance, "enamel", [x, distance - height * 0.17, 1.22], [0.48, 0.16, 0.075]);
  }
  lamp("beacon", "signal", "redLight", [5 + 17 * 0.49 * 0.27, 96, 17.24], [0.52, 0.52, 0.5], 4);
  lamp("screen", "signal", "screen", [-3.85, 6.55, 1.58], [0.82, 0.065, 3.54]);
  slab("post", "steel", [-3.85, 6.63, 1.58], [0.88, 0.085, 3.58], 0.015);
}
