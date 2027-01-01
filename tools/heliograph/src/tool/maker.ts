// Runs in the background and makes one shape at a time, so the tool never freezes.
import type { CloseUp } from "../engine/solid.ts";
import { cameraFor, makeShape } from "../engine/scene.ts";
import type { State } from "../engine/world.ts";
import world from "../world/index.ts";
import lab from "../world/lab/index.ts";

export interface Order {
  lab: boolean;
  state: State;
  thing: string;
  key: string;
  /** Put the detail where this camera can see it. */ camera?: CloseUp;
}
addEventListener("message", ({ data: o }: MessageEvent<Order>) => {
  try {
    const t = (o.lab ? lab : world).build(o.state).things.find((t) => t.id === o.thing);
    if (t?.shape.key !== o.key) return postMessage({ stale: true });
    const began = performance.now(),
      made = makeShape(t.shape, o.camera && cameraFor(t, o.camera)),
      { mesh, tree } = made,
      all = [mesh, ...(mesh.block ? [mesh.block] : [])].flatMap((m) => [
        m.pos,
        m.nor,
        m.idx,
        ...(m.marks ? [m.marks] : []),
        ...(m.paper ? [m.paper] : []),
      ]);
    postMessage(
      { made, ms: performance.now() - began },
      { transfer: [...new Set([...all, tree.nodes, tree.order].map((a) => a.buffer))] }
    );
  } catch (e) {
    postMessage({ error: `"${o.thing}" couldn't be made. ${e instanceof Error ? e.message : String(e)}` });
  }
});
