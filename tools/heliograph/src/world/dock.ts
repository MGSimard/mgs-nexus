// The dock, from art/levels/observatory-dock.png: leaning basalt around an opening, a round basin with steps, lit plates, and the island.
import { type V3, hard, loft, noise, turned } from "../engine/shape.ts";
import {
  type Solid,
  around,
  boulder,
  carve,
  columns,
  flakes,
  ground,
  pie,
  stones,
  sweep,
  weathered,
} from "../engine/solid.ts";
import { type Lamp, type Thing, shape } from "../engine/world.ts";

const basin: [number, number] = [3.5, 17];
/** Where players stand. Stone near these is made finer. */
const spots: V3[] = [
  [0, -2, 3.2],
  [-4.6, 8.9, 3.1],
  [2.6, 7.4, 1.5],
  [-2.2, 3.1, 2.5],
  [6.4, 9, 2.6],
];

/** A leaning slab: an outline of [x, z] at the opening, and where that outline has moved to behind the player. Its folds and its tool marks follow the lean. */
function leaning(front: [number, number][], back: [number, number][], along: V3, near: V3[]) {
  const middle = front.map(([x, z], i): [number, number] => [
      x + (back[i]![0] - x) * 0.42,
      z + (back[i]![1] - z) * 0.42,
    ]),
    all = [...front, ...back],
    base = sweep([
      { y: -9, points: back },
      { y: 4, points: middle },
      { y: 12.6, points: front },
    ]);
  const folded = columns(base, { along, size: 1.9, deep: 0.5, length: 9, lean: 0.26, chip: 0.05 }),
    hewn = flakes(flakes(folded, 0.34, 0.035, { along, stretch: 7 }), 0.085, 0.009, { along, stretch: 5, seed: 4 });
  return carve(weathered(hewn, 0.12, 0.05), {
    from: [Math.min(...all.map((p) => p[0])) - 0.1, -9, Math.min(...all.map((p) => p[1])) - 0.1],
    to: [Math.max(...all.map((p) => p[0])) + 0.1, 12.6, Math.max(...all.map((p) => p[1])) + 0.1],
    cell: around(near, 0.05, 0.014),
    plain: base,
  });
}
/** Worn paving with open joints, on any base. */
const paved = (base: Solid, seed: number) =>
  weathered(
    flakes(
      stones(base, {
        across: [1, 0.2, 0],
        up: [-0.2, 1, 0],
        width: 1.9,
        height: 1.25,
        joint: 0.024,
        deep: 0.05,
        uneven: 0.018,
        chip: 0.022,
        seed,
      }),
      0.3,
      0.006
    ),
    0.1,
    0.04
  );
function floor(c: typeof basin, near: V3[], pave: typeof paved) {
  const base = pie(c, 8, 27, 200, 345, -1.5, 0.4);
  return carve(pave(base, 3), {
    from: [-24, -11, -1.5],
    to: [31, 12, 0.5],
    cell: around(near, 0.035, 0.016),
    plain: base,
  });
}
function step(c: typeof basin, i: number, near: V3[], pave: typeof paved) {
  const base = pie(c, 7.6 + i * 1.15, 22, 152 + i * 2, 236 - i * 7, -1.5, 0.4 + i * 0.34);
  return carve(pave(base, 10 + i), {
    from: [-19, -6, -0.3],
    to: [-0.5, 28, 0.5 + i * 0.34],
    cell: around(near, 0.035, 0.016),
    plain: base,
  });
}
function plate(w: number, left: number, right: number, top: number) {
  return hard(
    loft(
      [-0.02, 0.02].map((y) =>
        [
          [-w / 2, left],
          [w / 2, right],
          [w / 2, top],
          [-w / 2, top],
        ].map(([x, z]): V3 => [x!, y, z!])
      )
    )
  );
}
function island() {
  const height = (x: number, y: number) => {
    const along = x < 42 ? (x + 76) / 118 : 1 - (x - 42) / 46,
      across = 1 - Math.abs(y) / (20 + 34 * Math.max(0, along));
    if (along < 0 || across < 0) return -3;
    const ridge = 41 * along ** 1.25 * (1 - 0.22 * Math.exp(-(((x - 8) / 9) ** 2))),
      fold = 1 - Math.abs(noise(x * 0.09 + y * 0.05, y * 0.07, 2) * 2 - 1);
    return ridge * across ** 0.85 * (0.8 + 0.28 * fold) - 1.2;
  };
  return carve(
    flakes(
      columns(ground(height), {
        along: [-0.55, 0.2, 1],
        size: 17,
        deep: 5,
        length: 90,
        lean: 0.34,
        chip: 0.3,
        seed: 8,
      }),
      3.4,
      0.5,
      { along: [-0.55, 0.2, 1], stretch: 6 }
    ),
    { from: [-78, -60, -2.5], to: [92, 60, 44], cell: 0.8, plain: ground(height), steep: 2 }
  );
}

export function dock(): { things: Thing[]; lamps: Lamp[] } {
  const plates = [
      { x: -4.75, y: 8.2, w: 0.5, l: 6.35, r: 6.75 },
      { x: -3.75, y: 7.7, w: 1.05, l: 5.35, r: 6.6 },
      { x: -3.45, y: 6.8, w: 0.68, l: 3.2, r: 3.95 },
      { x: -2.7, y: 7.6, w: 0.55, l: 4.55, r: 5.1 },
    ],
    peak: V3 = [188, 418, 40.5];
  return {
    things: [
      {
        id: "water",
        material: "water",
        shape: shape(() =>
          loft(
            [[-0.01], [0]].map(([z]) =>
              [
                [-3000, -60],
                [3000, -60],
                [3000, 5000],
                [-3000, 5000],
              ].map(([x, y]): V3 => [x!, y!, z!])
            )
          )
        ),
      },
      { id: "floor", material: "flags", shape: shape(floor, basin, spots, paved) },
      ...[1, 2, 3, 4].map((i): Thing => ({
        id: `step.${i}`,
        material: "flags",
        shape: shape(step, basin, i, spots, paved),
      })),
      {
        id: "wall.left",
        material: "basalt",
        shape: shape(
          leaning,
          [
            [-7.6, 1],
            [-4.3, 6.5],
            [-9, 15],
            [-17, 12],
            [-17, 1],
          ],
          [
            [-10.5, 0],
            [-6.5, 8],
            [-9, 17],
            [-19, 14],
            [-19, 0],
          ],
          [0.5, 0.12, 1],
          spots
        ),
      },
      {
        id: "roof",
        material: "basalt",
        shape: shape(
          leaning,
          [
            [-4.9, 6.1],
            [7.4, 9.1],
            [9, 15],
            [-10, 15],
          ],
          [
            [-8, 8.4],
            [10, 11.5],
            [12, 18],
            [-12, 18],
          ],
          [1, 0.5, 0.3],
          spots
        ),
      },
      {
        id: "wall.right",
        material: "basalt",
        shape: shape(
          leaning,
          [
            [7.0, 9.8],
            [10.1, 4.2],
            [17, 4],
            [17, 14],
            [9, 14],
          ],
          [
            [10, 12],
            [13.5, 4],
            [20, 4],
            [20, 16],
            [12, 16],
          ],
          [-0.5, 0.1, 1],
          spots
        ),
      },
      {
        id: "foot.right",
        material: "basalt",
        shape: shape(
          leaning,
          [
            [10.4, 5.1],
            [7.9, -0.8],
            [17, -0.8],
            [17, 5.4],
          ],
          [
            [14, 5],
            [11.5, -0.8],
            [20, -0.8],
            [20, 5],
          ],
          [0.4, 0.1, 1],
          spots
        ),
      },
      {
        id: "boulder",
        material: "rock",
        at: [10.4, 9.6, 0.3],
        turn: [0, 0, 20],
        shape: shape(
          (near: V3[]) =>
            carve(
              weathered(
                flakes(flakes(boulder([6.4, 5.4, 2.1], 5, 13), 0.5, 0.04), 0.11, 0.009, { seed: 2 }),
                0.12,
                0.05
              ),
              { from: [-3.3, -2.8, -1.1], to: [3.3, 2.8, 1.1], cell: around(near, 0.05, 0.01) }
            ),
          spots.map(([x, y, z]): V3 => [x - 10.4, y - 9.6, z - 0.3])
        ),
      },
      ...plates.map((p, i): Thing => ({
        id: `plate.${i + 1}`,
        material: "plate",
        at: [p.x, p.y, 0],
        turn: [0, 0, i * 3 - 5],
        shape: shape(plate, p.w, p.l, p.r, 11),
      })),
      { id: "island", material: "island", at: [146, 418, 0], shape: shape(island) },
      {
        id: "beacon.mast",
        material: "rock",
        at: [peak[0], peak[1], peak[2] - 4],
        shape: shape(() =>
          turned(
            [
              [0.6, -5],
              [0.3, 4],
            ],
            12
          )
        ),
      },
    ],
    lamps: [{ id: "beacon", at: peak, color: [1, 0.07, 0.04], power: 420, size: 0.75 }],
  };
}
