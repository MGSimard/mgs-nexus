// How long each shape takes to make and how many triangles it has: `node server/shapes.ts`
import { buildScene } from "../src/engine/scene.ts";
import world from "../src/world/lab/index.ts";
const s = buildScene(world, world.start.state);
for (const t of s.things)
  console.log(
    t.id.padEnd(14),
    String(t.tris).padStart(9),
    t.low.map((n) => n.toFixed(1)).join(","),
    "to",
    t.high.map((n) => n.toFixed(1)).join(",")
  );
console.log(
  "all",
  s.tris,
  "triangles in",
  Math.round(s.took),
  "ms,",
  Math.round(process.memoryUsage().rss / 1e6),
  "MB"
);
const hit = s.pick(world.views[world.start.view]!.at, [0, 1, -0.2]);
console.log("straight ahead and down:", hit?.id, hit?.distance.toFixed(2));
