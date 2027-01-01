import { type V3 } from "../../engine/shape.ts";
import { defineWorld, type Material, type State, type Thing, type View } from "../../engine/world.ts";
import { milling, scaleMarks, studioSky } from "./maps.ts";
import desk from "../lab-lights.json";
import { type Alcove, alcove, courtyard, finish, stands, yard } from "./pieces.ts";
import {
  bay,
  bench,
  bounceBay,
  coast,
  filmBay,
  finishes,
  finishesBay,
  machineBay,
  reflectance,
  transmissionBay,
  weatherBay,
} from "./fixtures.ts";

const plain = (color: V3, rough = 0.7, metal = 0): Material => ({ kind: "plain", color, rough, metal });
const stone: Material = {
  kind: "stone",
  color: [0.052, 0.059, 0.069],
  color2: [0.18, 0.177, 0.17],
  rough: 0.53,
  grain: 8,
  bump: 0.32,
};
const materials: Record<string, Material> = {
  stone,
  wetStone: { ...stone, wet: 1 },
  flatStone: { ...stone, bump: 0 },
  flatWetStone: { ...stone, wet: 1, bump: 0 },
  graphite: plain([0.046, 0.05, 0.061]),
  grey: plain([0.18, 0.18, 0.18]),
  chalk: plain([0.68, 0.68, 0.68]),
  black: plain([0.009, 0.01, 0.012], 0.9),
  enamel: plain([0.78, 0.76, 0.69], 0.29),
  steel: plain([0.37, 0.41, 0.46], 0.29, 0.95),
  alloy: {
    kind: "metal",
    color: [0.46, 0.32, 0.17],
    color2: [0.15, 0.07, 0.034],
    rough: 0.26,
    metal: 0.98,
    bump: 0.08,
    grain: 14,
    stretch: [0.32, 1, 3],
  },
  vermilion: plain([0.63, 0.055, 0.021]),
  teal: plain([0.028, 0.42, 0.39]),
  mineral: plain([0.54, 0.64, 0.61], 0.19),
  glass: { ...plain([0.88, 0.95, 0.98], 0.02), volume: { ior: 1.49, absorption: [0.34, 0.075, 0.035] } },
  jade: { ...plain([0.54, 0.64, 0.61], 0.19), volume: { ior: 1.46, absorption: [5, 1.3, 2.2], scattering: 19 } },
  water: { kind: "water", color: [0.008, 0.013, 0.018], rough: 0.055 },
  whiteLight: { kind: "glow", color: [0, 0, 0], glow: [8, 8, 8] },
  warmLight: { kind: "glow", color: [0, 0, 0], glow: [12, 8.2, 5.3] },
  redLight: { kind: "glow", color: [0, 0, 0], glow: [8, 0.24, 0.075] },
  emberLight: { kind: "glow", color: [0, 0, 0], glow: [210000, 140000, 84000] },
  duskLight: { kind: "glow", color: [0, 0, 0], glow: [0.42, 0.5, 0.62] },
  springWater: { kind: "water", color: [0.05, 0.085, 0.09], rough: 0.055 },
  screen: { kind: "dots", color: [0.13, 0.12, 0.1], metal: 0.68, rough: 0.29, glow: [110, 64, 32] },
};
for (const [i, rough] of finishes.entries()) {
  materials["base" + i] = plain([0.41, 0.42, 0.43], rough);
  materials["metal" + i] = plain([0.41, 0.42, 0.43], rough, 1);
  materials["brushed" + i] = { ...materials["metal" + i]!, anisotropy: 0.86 };
}
for (const [i, value] of reflectance.entries()) materials["card" + i] = plain([value, value, value]);

for (const base of ["stone", "wetStone", "flatStone", "flatWetStone"]) {
  for (const tide of [0.03, 1.14])
    materials[base + tide] = {
      ...materials[base]!,
      weather: { tide, salt: 0.53, polish: 0.95, scratches: 0.48 },
    };
}
for (const normal of [false, true])
  for (const decal of [false, true]) {
    materials["panel" + Number(normal) + Number(decal)] = {
      ...materials.steel!,
      normalMap: normal ? { image: milling, metres: 0.33, strength: 0.54 } : undefined,
      decal: decal ? { image: scaleMarks, center: [0, 0.1], size: [1.04, 1.04] } : undefined,
    };
  }

// textures.ts swaps these for the real images. Shape workers never need them.
for (const [id, { color, metal }] of Object.entries(finish))
  for (const name of ["piece.", "bare."]) materials[name + id] = plain(color, 0.6, metal);

const locations: Record<string, [V3, number]> = {
  finish: [[-6.08, -5.36, 0], 90],
  stone: [[-6.08, -0.22, 0], 90],
  machine: [[6.08, -5.36, 0], -90],
  bounce: [[6.08, -0.22, 0], -90],
  film: [[-2.62, -9.64, 0], 180],
  rim: [[2.62, -9.64, 0], 180],
};
function gallery(things: Thing[], state: State) {
  const { slab } = bay(things, "hall", [0, 0, 0], 0);
  slab("foundation", "graphite", [0, -4, -0.44], [14.8, 14, 0.64]);
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 7; j++) {
      const material = state.wet && j >= 5 ? "wetStone" : "stone";
      slab("tile." + i + "." + j, material, [(i - 3) * 2.1, 2 * j - 10, -0.06], [2.09, 1.99, 0.12], 0.008);
    }
  slab("rear", "graphite", [0, -10.8, 2.3], [14.8, 0.38, 4.6]);
  for (const sign of [-1, 1]) {
    slab("wall" + sign, "graphite", [sign * 7.24, -4, 2.3], [0.32, 14, 4.6]);
    slab("pier" + sign, "stone", [sign * 5.49, 2.7, 2.19], [1.15, 0.64, 4.4], 0.07, [0, sign * -12, 0]);
    slab("inset" + sign, "alloy", [sign * 1.05, -2, -0.003], [0.034, 9.94, 0.012]);
    slab("soffit" + sign, "graphite", [sign * 4.64, -4, 4.5], [5.5, 14, 0.2]);
  }
  for (let i = 0; i < 6; i++) slab("beam." + i, "steel", [0, 2.72 - i * 2.66, 4.19], [14.2, 0.44, 0.42], 0.024);
  for (const [name, [at, yaw]] of Object.entries(locations)) {
    const b = bay(things, name, at, yaw);
    bench(b);
    switch (name) {
      case "finish":
        finishesBay(b, state);
        break;
      case "stone":
        weatherBay(b, state);
        break;
      case "machine":
        machineBay(b, state);
        break;
      case "bounce":
        bounceBay(b, state);
        break;
      case "film":
        filmBay(b);
        break;
      case "rim":
        transmissionBay(b, state);
        break;
    }
  }
  coast(bay(things, "coast", [0, 0, 0], 0), state);
}

const views: Record<string, View> = {};
function view(
  id: string,
  chapter: string,
  title: string,
  at: V3,
  yaw: number,
  pitch: number,
  lens: number,
  note: string
) {
  views[id] = { chapter, title, at, yaw, pitch, lens, note, links: [] };
}
function exhibit(
  id: string,
  chapter: string,
  title: string,
  name: string,
  note: string,
  eye: V3 = [0, -5.5, 1.86],
  pitch = -3,
  lens = 41,
  turn = 0
) {
  const [at, yaw] = locations[name]!,
    b = bay([], name, at, yaw);
  view(id, chapter, title, b.point(eye), yaw + turn, pitch, lens, note);
}

view(
  "gallery",
  "bench",
  "The gallery",
  [0, -7.56, 1.88],
  0,
  -2,
  23,
  "In Play, use the side edges to tour the level and the bottom edge to return here. In Cinematic, solo Sky to see the open roof and the bay without any lamps."
);
exhibit(
  "finish",
  "bench",
  "Roughness & metal",
  "finish",
  "Dielectrics above, metals below. Roughness runs from 0.06 through 0.18, 0.32 and 0.52 to 0.82. Solo Key and switch Brushed on to stretch the metal highlights."
);
exhibit(
  "stone",
  "bench",
  "Wet stone & wear",
  "stone",
  "Compare the middle and right stones under Rake. Relief changes the grain. Turn on Flutes to cut grooves into the outline and Salt to add a tide line. Wet and Wear control the film and chips.",
  [0, -5.4, 2.48],
  -11,
  39
);
exhibit(
  "study",
  "bench",
  "Material close-up",
  "stone",
  "Choose a material under Surfaces. Switch Relief off to isolate the colour and finish. AO adds cavity shading in Textured. Solo Rake in Cinematic to see the relief under grazing light.",
  [-1.42, -2.88, 1.41],
  0,
  32
);
exhibit(
  "machine",
  "bench",
  "Edges & seams",
  "machine",
  "The three panels have 0, 4 and 24 mm bevels and 20 mm gaps. Toggle Bevels under the Rake strip. Turn off Inlays to remove the raised markings.",
  [0, -5.5, 1.86],
  -3,
  42
);
exhibit(
  "dial",
  "bench",
  "Dial close-up",
  "machine",
  "Watch the narrow highlight across the middle panel and its right seam. Decals replaces raised ticks with ink. Normals adds milled grooves.",
  [1.16, -1.95, 2.1],
  -10,
  51,
  23
);
exhibit(
  "bounce",
  "light",
  "Contact & bounce",
  "bounce",
  "Solo Box in Cinematic. The spheres sit 0, 25 and 120 mm above the shelf. Toggle Colour to see how the side walls tint the white surfaces.",
  [0, -5.3, 1.94],
  -3,
  40
);
exhibit(
  "rim",
  "light",
  "Backlight & slats",
  "rim",
  "Solo Rim. Slats break up the light behind the samples. The fins are 20, 80 and 240 mm thick. Switch Glass on for the sphere and Scatter for the three fins.",
  [0, -5.36, 1.93],
  -4,
  41
);
exhibit(
  "caustics",
  "light",
  "Glass caustics",
  "rim",
  "Solo Beam in Cinematic. Pin the opaque shadow, then turn on Glass. Watch the light concentrate on the white plate as the image refines.",
  [1.1, -2.55, 1.58],
  -11,
  43,
  13
);
exhibit(
  "film",
  "light",
  "Highlights & grey",
  "film",
  "Each point is four times brighter than its left neighbour. Compare ACES, Bloom and Glare at the red centres and in the dark gaps. The middle card is 18% grey.",
  [0, -5.65, 1.82],
  -1,
  43
);
view(
  "shore",
  "coast",
  "Water & reflections",
  [0.75, 1.02, 1.16],
  28,
  -12,
  24,
  "Solo Signal to isolate the perforated screen and red beacon. Toggle Wet on the treads. Compare the broken reflections on the steps with the water."
);
view(
  "scatter",
  "coast",
  "Chips & shadows",
  [2.27, 1.74, 1.27],
  -20,
  -25,
  32,
  "Toggle Debris. Each fragment returns to the same place. Inspect the contact shadows and wet highlights against bare stone."
);
view(
  "distance",
  "coast",
  "Fog & silhouettes",
  [0, 2.52, 1.45],
  0,
  3,
  28,
  "The fins stand at 12, 24, 48 and 96 m from the gallery origin. Compare global Fog with a local bank of Mist. HDRI replaces the cloud sky. Follow the edges of the fins and the beacon through the haze."
);
view(
  "focus",
  "coast",
  "Near & far",
  [-3.04, 2.22, 1.52],
  -5,
  2,
  49,
  "Use the punched screen, the nearest rock and the red beacon as three focus distances. Enable Focus for the screen, then Far to focus on the beacon."
);

view(
  "court",
  "objects",
  "The courtyard",
  yard([]).point([0, -5.7, 1.9]),
  180,
  -2,
  18,
  "One object for every material. Click an alcove to walk up to it, then click an object to see it close."
);
const nearby: Record<Alcove, string> = {
  home: "Home & workshop",
  transit: "Transit & instruments",
  street: "Streets & courts",
  wild: "Wilderness",
};
for (const [id, title] of Object.entries(nearby) as [Alcove, string][]) {
  const b = alcove([], id);
  view(
    id,
    "objects",
    title,
    b.point([0, -5.1, 1.78]),
    b.yaw,
    -5,
    37,
    "Click an object to see it close. In Cinematic, solo Key or Rake to see what each lamp gives."
  );
}

const tour = Object.keys(views);
for (const [i, id] of tour.entries()) {
  const links = views[id]!.links;
  links.push(
    { edge: "left", to: tour[(i + tour.length - 1) % tour.length]! },
    { edge: "right", to: tour[(i + 1) % tour.length]! }
  );
  if (id !== "gallery") links.push({ edge: "back", to: "gallery" });
}
// Close-ups hang off their alcove and lead to each other, so they stay out of the tour.
const reach: Record<string, number> = {};
for (const id of Object.keys(nearby) as Alcove[]) {
  views.court!.links.push({ on: id + ".*", to: id });
  const here = Object.entries(stands).filter(([, [where]]) => where === id),
    b = alcove([], id);
  for (const [i, [name, [, eye, target, lens, label, on, note]]] of here.entries()) {
    const [x, y, z] = [0, 1, 2].map((k) => target[k]! - eye[k]!) as V3,
      flat = Math.hypot(x, y);
    view(
      name,
      "close",
      label,
      b.point(eye),
      b.yaw - (Math.atan2(x, y) * 180) / Math.PI,
      (Math.atan2(z, flat) * 180) / Math.PI,
      lens,
      note
    );
    reach[name] = Math.hypot(flat, z);
    views[id]!.links.push({ on: id + "." + on, to: name });
    views[name]!.links.push(
      { edge: "left", to: here[(i + here.length - 1) % here.length]![0] },
      { edge: "right", to: here[(i + 1) % here.length]![0] },
      { edge: "back", to: id }
    );
  }
}
views.gallery!.links.push({ on: "coast.sea", to: "distance" });
views.rim!.links.push({ on: "rim.lens", to: "caustics" });
views.machine!.links.push({ on: "machine.dial.*", to: "dial" });
views.shore!.links.push({ on: "coast.screen", to: "focus" });

export default defineWorld({
  title: "Render lab",
  picture: [1280, 720],
  exposure: 1.4,
  desk,
  start: {
    view: "gallery",
    state: {
      textures: false,
      wet: true,
      wear: true,
      relief: true,
      flutes: false,
      salt: false,
      bevels: true,
      inlays: true,
      decals: false,
      normals: false,
      brushed: false,
      debris: true,
      colour: true,
      slats: true,
      glass: false,
      scatter: false,
      fog: true,
      clouds: true,
      mist: false,
      hdri: false,
      ao: false,
      aces: false,
      bloom: false,
      glare: false,
      focus: false,
      far: false,
    },
  },
  optics(state, id) {
    const distance: Record<string, number> = {
      gallery: 10,
      study: 2.52,
      dial: 1.92,
      caustics: 2.55,
      shore: 6.6,
      scatter: 2.8,
      distance: 10,
      focus: 4.24,
      court: 12.7,
      ...reach,
    };
    return {
      focus: state.focus ? (state.far ? 94 : Number(state.metres) || distance[id ?? ""] || 5.45) : undefined,
      fStop: state.focus ? Number(state.stop) || 1.4 : undefined,
      blades: 7,
      aces: !!state.aces,
      bloom: state.bloom ? Number(state.halo ?? 0.048) : 0,
      glare: state.glare ? Number(state.rays ?? 0.036) : 0,
    };
  },
  chapters: [
    { id: "bench", title: "Surfaces & construction", start: "gallery" },
    { id: "light", title: "Light & optics", start: "bounce" },
    { id: "coast", title: "Coast", start: "shore" },
    { id: "objects", title: "Objects", start: "court" },
    { id: "close", title: "Objects up close", start: "mended-weave" },
  ],
  views,
  materials,
  build(state) {
    const things: Thing[] = [];
    gallery(things, state);
    courtyard(things, state);
    return {
      things,
      lamps: [],
      sky: {
        horizon: [0.52, 0.56, 0.62],
        zenith: [0.19, 0.22, 0.28],
        clouds: state.clouds ? 1.35 : 0,
        fog: state.fog ? 0.018 : 0,
        fogTop: 9,
        ambient: [0.12, 0.13, 0.15],
        mist: state.mist ? { at: [-2, 10, 0.44], radii: [9, 7, 1.8], density: 0.16 } : undefined,
        hdri: state.hdri ? { image: studioSky(), yaw: Number(state.rotation ?? 0) } : undefined,
        occlusion: state.ao ? 0.48 : 0,
        key: { from: [-0.38, 0.36, 0.8], color: [0.63, 0.66, 0.72] },
      },
    };
  },
});
