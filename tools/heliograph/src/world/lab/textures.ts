import type { Material, World } from "../../engine/world.ts";
import { coastalTextures } from "../textures/index.ts";
import { studyMaterial } from "../textures/pbr.ts";
import {
  type Sample,
  type Variant,
  courtyardFinish,
  parentStudy,
  samples,
  studies,
  studySize,
} from "../textures/studies.ts";
import { basalt } from "./basalt.ts";
import { brush } from "./refine.ts";
import { finish } from "./pieces.ts";

// The stand and the courtyard share these, so each image is on the card once.
const loading = new Map<Sample, Promise<Material>>();
const recipes: Record<Variant, () => Promise<Material>> = {
  "hybrid-basalt": async () => basalt((await images("split-basalt")).pbr),
  "procedural-basalt": () => basalt(),
  "natural-basalt": () => basalt("natural"),
  "machined-alloy": async () => brush(await images("brushed-alloy"), 67, 0.085, 0.12),
};
function images(id: Sample): Promise<Material> {
  let m = loading.get(id);
  if (!m) {
    m = Object.hasOwn(recipes, id) ? recipes[id as Variant]() : studyMaterial(parentStudy(id), undefined, 1024);
    loading.set(id, m);
  }
  return m;
}
let pieces: Record<string, Material> = {};
/** Loads the images for the courtyard's objects. */
export async function loadPieces() {
  const made: Record<string, Material> = {};
  await Promise.all(
    studies.map(async (id) => {
      const { size, wrap, wet, volume } = finish[id],
        material = await images(courtyardFinish[id] ?? id),
        pbr = { ...material.pbr!, size, wrap };
      made["piece." + id] = { ...material, wet, volume, pbr };
      made["bare." + id] = { ...material, wet, volume, pbr: { ...pbr, strength: 0 } };
    })
  );
  pieces = made;
}
export const dress = (world: World): World => ({ ...world, materials: { ...world.materials, ...pieces } });

// Shape workers import the fixtures too. Only the editor needs the image data.
const maps = await coastalTextures();

// A temporary agent look can use a different study from the one currently on the bench.
export async function prepareStudy(world: World, choice: unknown, current?: unknown) {
  const id = samples.find((name) => name === choice);
  if (choice && !id) throw new Error("Unknown material study. Choose " + samples.join(", ") + ".");
  if (id && !world.materials["study." + id]) {
    const material = await images(id),
      pbr = { ...material.pbr!, size: studySize(id) };
    world.materials["study." + id] = { ...material, pbr };
    world.materials["flat." + id] = { ...material, pbr: { ...pbr, strength: 0 } };
    const { size, wrap, wet, volume } = finish[parentStudy(id)];
    world.materials["review." + id] = { ...material, wet, volume, pbr: { ...pbr, size, wrap } };
  }
  for (const name of samples)
    if (name !== id && name !== current) {
      delete world.materials["study." + name];
      delete world.materials["flat." + name];
      delete world.materials["review." + name];
    }
}

export function withTextures(lab: World): World {
  const materials = { ...lab.materials, ...pieces };
  for (const [id, base] of Object.entries(lab.materials)) {
    if (base.kind === "stone") {
      const weather = base.weather && { ...base.weather, crust: maps.crust };
      const stone: Material = { ...base, bump: (base.bump ?? 0) * 0.36, weather };
      materials["cleft." + id] = { ...stone, detail: maps.split };
      materials["paving." + id] = { ...stone, detail: maps.honed };
    }
    if (id.startsWith("panel")) materials["brushed." + id] = { ...base, detail: maps.brushed, anisotropy: 0.48 };
  }
  return {
    ...lab,
    materials,
    build(state) {
      const room = lab.build(state);
      const sample = state.review && samples.find((id) => id === state.study);
      if (sample) {
        const target = "piece." + parentStudy(sample);
        for (const t of room.things) if (t.material === target) t.material = "review." + sample;
      }
      if (state.textures)
        for (const t of room.things) {
          const finish =
            t.id.startsWith("hall.tile.") ||
            t.id.startsWith("coast.step.") ||
            t.id === "coast.ledge" ||
            t.id === "stone.sill"
              ? "paving"
              : t.id.startsWith("machine.panel.")
                ? "brushed"
                : "cleft";
          const name = finish + "." + t.material;
          if (materials[name]) t.material = name;
        }
      return room;
    },
  };
}
