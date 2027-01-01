// What a world is made of. Files in src/world use these, and the tool only reads them.
import type { Mesh, V3 } from "./shape.ts";

export interface Shape {
  key: string;
  make(): Mesh;
}
const text = (_: string, v: unknown) =>
  typeof v === "function" ? v.toString() : ArrayBuffer.isView(v) ? Array.from(v as Float32Array) : v;
/**
 * A shape that is only made again when its own recipe changes, so an edit elsewhere shows up at once.
 * The recipe is the function's text and its arguments. Pass helper functions as arguments, or a change inside them goes unnoticed.
 */
export const shape = <A extends unknown[]>(make: (...args: A) => Mesh, ...args: A): Shape => ({
  key: make.toString() + JSON.stringify(args, text),
  make: () => make(...args),
});

export type Kind = "plain" | "stone" | "floor" | "metal" | "water" | "dots" | "glow";
/** Linear RGBA, four floats per texel. Treat the pixels as immutable once shared with a scene. */
export interface ImageMap {
  width: number;
  height: number;
  pixels: Float32Array | Float16Array;
}
export interface SurfaceMap {
  image: ImageMap;
  metres: number;
}
/**
 * One image, `size` metres across and up. It lies where the mesh's own `paper` puts it. Without that it's fitted to the front and back (local x,z),
 * and cutouts pierce the whole slab. Past its edges it runs backwards, so it repeats without a seam.
 */
export interface PbrMap {
  base: ImageMap; // linear RGB and either cavity visibility, opacity or film coverage
  response: ImageMap; // tangent slopes (+Y up), roughness and metallic
  size: [number, number];
  layer?: "cutout" | "film";
  strength?: number;
  /** Wrap it around a shape that has no `paper`, such as carved stone. Each object starts at its own spot on the image. */
  wrap?: boolean;
}
export interface Optics {
  /** Metres along the camera axis. Omit either this or fStop for a pinhole. */
  focus?: number;
  fStop?: number;
  blades?: number;
  aces?: boolean;
  bloom?: number;
  glare?: number;
}
export interface Material {
  kind: Kind;
  color: V3;
  /** The colour it varies towards. */
  color2?: V3;
  rough?: number;
  metal?: number;
  /** Strength and size of the small relief, and how far it stretches along each axis of the object. */
  bump?: number;
  grain?: number;
  stretch?: V3;
  /** 0 is dry and 1 is soaked, which makes it reflect. Under a `pbr` image it's an even, clear film. */
  wet?: number;
  /** Signed strength along the object's local grain. */
  anisotropy?: number;
  weather?: { tide: number; salt: number; polish: number; scratches: number; crust?: SurfaceMap };
  /** Local scale, colour gain, signed slopes and roughness variation from a monochrome surface. */
  detail?: SurfaceMap;
  pbr?: PbrMap;
  normalMap?: { image: ImageMap; metres: number; strength: number };
  /** A stamp on the front (-y) face in local x,z metres. */
  decal?: { image: ImageMap; center: [number, number]; size: [number, number] };
  /** A closed dielectric. Absorption and scattering coefficients are per metre. */
  volume?: { ior: number; absorption: V3; scattering?: number };
  /** Light it gives off. The object becomes a lamp of its own shape, so it needs no separate lamp. */
  glow?: V3;
}
export interface Thing {
  id: string;
  shape: Shape;
  material: string;
  at?: V3;
  /** Degrees around x, y and z. */ turn?: V3;
  /** How strongly its material glows. 0 switches it off and leaves the object as it is. */ power?: number;
  /** Its slider on the light desk. Normally the part of its id before the dot. */ light?: string;
}
export interface Lamp {
  id: string;
  /** Its slider on the light desk. Normally the part of its id before the dot. */ light?: string;
  at: V3;
  color: V3;
  power: number;
  size: number;
  /** Hide the bulb itself. */ hidden?: boolean;
}
export interface Sky {
  horizon: V3;
  zenith: V3;
  clouds: number;
  fog: number;
  fogTop?: number;
  mist?: { at: V3; radii: V3; density: number };
  hdri?: { image: ImageMap; yaw?: number };
  /** Radius in metres for occlusion in Textured. */
  occlusion?: number;
  /** The 1997 renderer has no bounced light. It uses these instead. */
  ambient: V3;
  key: { from: V3; color: V3 };
}

export type State = Record<string, string | number | boolean>;
export type Link = ({ on: string } | { edge: "left" | "right" | "back" }) &
  ({ to: string } | { does: (s: State) => State; says: string });
export interface View {
  chapter: string;
  title: string;
  note?: string;
  at: V3;
  /** Degrees: 0 faces +y, and positive turns left. */ yaw: number;
  pitch: number;
  /** Millimetres, as on a 36 mm camera. */ lens: number;
  links: Link[];
}
/** A slider on the light desk: how strong, and what colour it's tinted. */
export interface Level {
  power: number;
  tint?: V3;
}
/** Sliders by lamp group, for every view and then for single views. "sky" is daylight. */
export interface Desk {
  everywhere: Record<string, Level>;
  views: Record<string, Record<string, Level>>;
}
export interface World {
  title: string;
  picture: [width: number, height: number];
  exposure: number;
  optics?(state: State, view?: string): Optics;
  start: { view: string; state: State };
  chapters: { id: string; title: string; start: string }[];
  views: Record<string, View>;
  materials: Record<string, Material>;
  /** The light desk, kept in src/world/lights.json. */
  desk?: Desk;
  /** How strong each group of lamps is in a state, from 0. Pictures that differ only in this are traced once and mixed twice. */
  lights?(state: State): Record<string, number>;
  build(state: State): { things: Thing[]; lamps: Lamp[]; sky: Sky };
}
export const defineWorld = (w: World) => w;

export const stateKey = (s: State) =>
  Object.entries(s)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`)
    .join(",");
/** Every picture a player can reach from the start, and anything wrong on the way there. */
export function explore(w: World) {
  const pictures: { view: string; state: State }[] = [],
    problems: string[] = [],
    seen = new Set<string>(),
    queue = [w.start];
  while (queue.length && pictures.length < 2000) {
    const p = queue.shift()!,
      key = `${p.view}|${stateKey(p.state)}`,
      v = w.views[p.view];
    if (seen.has(key)) continue;
    seen.add(key);
    if (!v) {
      problems.push(`There is no view called "${p.view}".`);
      continue;
    }
    pictures.push(p);
    if (!v.links.some((l) => "to" in l)) problems.push(`"${p.view}" has no way out.`);
    for (const l of v.links)
      queue.push("to" in l ? { view: l.to, state: p.state } : { view: p.view, state: l.does(p.state) });
  }
  for (const id in w.views) if (!pictures.some((p) => p.view === id)) problems.push(`Nothing leads to "${id}".`);
  for (const c of w.chapters)
    if (!w.views[c.start]) problems.push(`Chapter "${c.id}" starts at a missing view, "${c.start}".`);
  return { pictures, problems: [...new Set(problems)] };
}
