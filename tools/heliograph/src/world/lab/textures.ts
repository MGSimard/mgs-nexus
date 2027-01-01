import type { Material, World } from "../../engine/world.ts";
import { coastalTextures } from "../textures/index.ts";
import { studyMaterial } from "../textures/pbr.ts";
import { type Study, studies, studySize } from "../textures/studies.ts";
import { finish } from "./pieces.ts";

// The stand and the courtyard share these, so each image is on the card once.
const loading = new Map<Study, Promise<Material>>();
function images(id: Study) {
  let m = loading.get(id);
  if (!m) loading.set(id, (m = studyMaterial(id, undefined, 1024)));
  return m;
}
let pieces: Record<string, Material> = {};
/** Loads the images for the courtyard's objects. */
export async function loadPieces() {
  const made: Record<string, Material> = {};
  await Promise.all(
    studies.map(async (id) => {
      const { size, wrap, wet, volume } = finish[id],
        material = await images(id),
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
  const id = studies.find((name) => name === choice);
  if (choice && !id) throw new Error("Unknown material study. Choose " + studies.join(", ") + ".");
  if (id && !world.materials["study." + id]) {
    const material = await images(id),
      pbr = { ...material.pbr!, size: studySize(id) };
    world.materials["study." + id] = { ...material, pbr };
    world.materials["flat." + id] = { ...material, pbr: { ...pbr, strength: 0 } };
  }
  for (const name of studies)
    if (name !== id && name !== current) {
      delete world.materials["study." + name];
      delete world.materials["flat." + name];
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
