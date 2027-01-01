import {
  type Camera,
  FINE,
  MAX,
  MODES,
  type Mode,
  type Negative,
  type Options,
  SMOOTH,
  type Style,
  axes,
  openRenderer,
  quick,
  traced,
} from "../engine/renderer.ts";
import { type Made, type Scene, buildScene, carvedShape, forgetShapes, knows, learn } from "../engine/scene.ts";
import { type V3, add, cross, dot, scale, sub, unit } from "../engine/shape.ts";
import { type Desk, type Link, type State, type View, type World, explore, stateKey } from "../engine/world.ts";
import adventure from "../world/index.ts";
import lab from "../world/lab/index.ts";
import { type Levels, deskPanel, gains, setLevels } from "./desk.ts";
import { $, h } from "./dom.ts";
import { mapSignature } from "../engine/maps.ts";
import { labSwitches, lensPanel } from "./lab.ts";
import type { Order } from "./maker.ts";
import { Stale, makeAll, took } from "./makers.ts";
/* oxlint-disable import/default -- Vite exports the source text of ?raw imports as the default. */
import SHAPES from "../engine/shape.ts?raw";
import SOLIDS from "../engine/solid.ts?raw";
import CONTOUR from "../engine/contour.ts?raw";
/* oxlint-enable import/default */

const canvas = $<HTMLCanvasElement>("view"),
  marks = $<HTMLCanvasElement>("marks"),
  frame = $("frame"),
  still = $<HTMLImageElement>("still"),
  splitter = $("split"),
  caption = $("caption"),
  sheetBox = $("sheet");
const NAMES: Record<Mode, string> = {
  wireframe: "Wireframe",
  grey: "Grey box",
  fullbright: "Fullbright",
  textured: "Textured",
  classic: "1997",
  cinematic: "Cinematic",
};

// ---------- what the tool is looking at ----------
// `stamp` changes when the light has to be traced again, and `edits` when anything in the world does.
const isLab = new URLSearchParams(location.search).get("level") === "lab";
const session = isLab ? "tool.lab" : "tool",
  studio = isLab ? "/studio/lab" : "/studio";
if (isLab) document.title = "Render lab · Heliograph Engine";
const labMaps = isLab ? await import("../world/lab/textures.ts") : undefined;
let world: World = labMaps ? labMaps.withTextures(lab) : adventure,
  scene: Scene,
  trouble = "",
  stamp = 0,
  edits = 0;
const saved = JSON.parse(sessionStorage.getItem(session) ?? "{}") as Partial<{
  view: string;
  cam: Camera;
  mode: Mode;
  state: State;
  compare: boolean;
  old: boolean;
  greys: boolean;
}>;
let view: string | undefined = saved.cam ? saved.view : world.start.view,
  state: State = { ...world.start.state, ...saved.state },
  mode: Mode = saved.mode ?? "textured";
// Lab switches describe one experiment. Rendering every combination would double the queue for each switch.
const itinerary = (w: World) => explore(isLab ? { ...w, start: { ...w.start, state } } : w);
let route = itinerary(world);
const camOf = (v: View): Camera => ({ at: [...v.at], yaw: v.yaw, pitch: v.pitch, lens: v.lens });
let cam: Camera = saved.cam ?? camOf(world.views[world.start.view]!),
  compare = saved.compare ?? false,
  old = saved.old ?? false,
  split = 0.5,
  full = false,
  play = false,
  greys = saved.greys ?? false,
  useStills = false,
  showLinks = false,
  map: { cut: number; back: Camera; view?: string } | undefined,
  sheet = false,
  chosen = "";
const keep = () =>
  sessionStorage.setItem(session, JSON.stringify({ view, cam: map?.back ?? cam, mode, state, compare, old, greys }));
const fail = (e: unknown) => {
  trouble = e instanceof Error ? e.message : String(e);
  console.error(trouble);
  draw();
};
const gpu = await openRenderer(canvas, fail, () => {
  trouble = "";
  stamp++;
  edits++;
  draw();
}).catch((e) => {
  document.body.textContent = e.message;
  import.meta.hot?.on("vite:afterUpdate", () => location.reload());
  throw e;
});

// ---------- the light desk ----------
const blankDesk: Desk = { everywhere: {}, views: {} };
let desk: Desk = world.desk ?? blankDesk,
  unsaved = false,
  alone = false,
  solo = "";
/** How much of each layer a picture uses. */
const mix = (v: string | undefined, s: State, trial?: Levels, with_: Desk = desk) =>
  gains(world, with_, scene.layers, v, s, trial);
const optics = (id: string | undefined, s: State) => world.optics?.(s, id);
const lensKey = (o: Options["optics"]) => [o?.focus, o?.fStop, o?.blades];
const options = (extra: Partial<Options> = {}): Options => ({
  optics: optics(view, state),
  exposure: world.exposure,
  cut: map?.cut,
  full,
  old,
  greys,
  split,
  gain: mix(view, state).map((g, i) => (solo && scene.layers[i] !== solo ? [0, 0, 0] : g)),
  chosen: play ? 0 : scene.things.findIndex((t) => t.id === chosen) + 1,
  ...extra,
});
const saveDesk = (d: Desk) =>
  fetch(`${studio}/desk`, { method: "POST", body: JSON.stringify(d) }).then((r) => r.json());

// ---------- making the world ----------
/** Shapes being made in the background. The old world stays on the screen until they're ready. */
interface Making {
  left: number;
  total: number;
  stop(): void;
  done: Promise<void>;
}
let making: Making | undefined;
/** The lab opens before the images on its objects have loaded. Nothing is rendered until they have. */
let dressed: Promise<void> | undefined;
/** Every shape a player could come across that hasn't been made yet, in any state. */
function missing(w: World) {
  const need = new Set<string>(),
    list: Order[] = [],
    states = new Map([state, ...itinerary(w).pictures.map((p) => p.state)].map((s) => [stateKey(s), s]));
  for (const s of states.values())
    for (const t of w.build(s).things) {
      const { key } = t.shape;
      if (need.has(key)) continue;
      need.add(key);
      if (!knows(key)) list.push({ lab: isLab, state: s, thing: t.id, key });
    }
  return { need, list };
}
function load(next: World, tries = 0) {
  making?.stop();
  making = undefined;
  let todo;
  try {
    todo = missing(next);
  } catch (e) {
    return fail(e);
  }
  const { need, list } = todo;
  if (!list.length) return show(next);
  const job = makeAll(list, (o, m) => {
      learn(o.key, m, need);
      mine.left--;
      if (scene) foot();
      else draw();
    }),
    mine: Making = (making = {
      left: list.length,
      total: list.length,
      stop: job.stop,
      done: job.done
        .then((ok) => {
          if (making !== mine) return;
          making = undefined;
          if (ok) show(next);
        })
        .catch(async (e) => {
          if (making !== mine) return;
          if (e instanceof Stale && tries < 20) {
            await sleep(150);
            if (making === mine) {
              load(next, tries + 1);
              await making?.done;
            }
          } else {
            making = undefined;
            fail(e);
          }
        }),
    });
  if (scene) foot();
  else draw();
}
const ready = async () => {
  await dressed;
  while (making) await making.done;
};
function show(next: World) {
  try {
    const s = buildScene(next, state, scene);
    world = next;
    if (!unsaved) desk = next.desk ?? blankDesk;
    if (s !== scene) {
      scene = s;
      stamp++;
      gpu.load(s);
    }
    edits++;
    route = itinerary(world);
    route.problems.push(...unseen(s));
    trouble = "";
    if (view && !world.views[view]) view = undefined;
    if (view && !map) cam = camOf(world.views[view]!);
  } catch (e) {
    return fail(e);
  }
  draw();
  if (sheet) void fillSheet();
}
function go(id: string, next = state) {
  const v = world.views[id];
  if (!v) return fail(`There is no view called "${id}".`);
  map = undefined;
  view = id;
  cam = camOf(v);
  if (sheet) toggleSheet();
  if (stateKey(next) !== stateKey(state)) {
    state = next;
    load(world);
  }
  keep();
  draw();
  showStill();
}

let carving: unknown;
/** The world with stonework made for one camera, at about the size of its pixels. */
async function closeUp(s: State, c: Camera, pixels: number, part?: { world: World; scene: Scene }) {
  const began = performance.now(),
    w = 320,
    hh = 180,
    w0 = part?.world ?? world,
    base = part?.scene ?? sceneIn(s),
    seen = await gpu.seen(base, c, w, hh),
    data = new Float32Array(w * hh * 2);
  const spots = new Float32Array(w * hh * 3),
    square = new Float32Array(w * hh),
    at = (i: number): V3 => [spots[i * 3]!, spots[i * 3 + 1]!, spots[i * 3 + 2]!];
  for (let i = 0; i < w * hh; i++)
    spots.set(
      scale(unit(rayAt(c, ((i % w) + 0.5) / w, (Math.floor(i / w) + 0.5) / hh)), seen[i * 4] ? seen[i * 4 + 1]! : 0),
      i * 3
    );
  for (let i = 0; i < w * (hh - 1); i++)
    square[i] =
      seen[i * 4] && seen[i * 4] === seen[i * 4 + 4] && seen[i * 4] === seen[(i + w) * 4]
        ? Math.abs(dot(unit(cross(sub(at(i + 1), at(i)), sub(at(i + w), at(i)))), unit(at(i))))
        : 0;
  // The farthest and most squarely seen thing within two pixels, because the finer stone won't end exactly where the coarse one does.
  for (let y = 0; y < hh; y++)
    for (let x = 0; x < w; x++) {
      let far = 0,
        most = 0;
      for (let j = Math.max(0, y - 2); j <= Math.min(hh - 1, y + 2); j++)
        for (let i = Math.max(0, x - 2); i <= Math.min(w - 1, x + 2); i++) {
          const o = j * w + i;
          far = Math.max(far, seen[o * 4] ? seen[o * 4 + 1]! : 1e9);
          most = Math.max(most, square[o]!);
        }
      data[(y * w + x) * 2] = far;
      data[(y * w + x) * 2 + 1] = most || 1;
    }
  const camera = { eye: c.at, ...axes(c), half: 18 / c.lens, pixels, depths: { data, w, h: hh } },
    own = new Map<string, Made>(),
    things = w0.build(s).things.filter((t) => carvedShape(t.shape.key));
  await makeAll(
    things.map((t) => ({ lab: isLab, state: s, thing: t.id, key: t.shape.key, camera })),
    (o, m) => own.set(o.thing, m)
  ).done;
  const made = own.size ? buildScene(w0, s, undefined, own) : base;
  carving = {
    ms: Math.round(performance.now() - began),
    triangles: made.tris,
    shapes: Object.fromEntries([...own].map(([id, m]) => [id, `${Math.round(took.get(id)!)} ms, ${m.tris} triangles`])),
  };
  return made;
}
/** The world in another state, such as with the lights off. The last one is kept, since making it holds up the screen for a moment. */
let other: { key: string; scene: Scene } | undefined;
function sceneIn(s: State) {
  if (stateKey(s) === stateKey(state)) return scene;
  const key = `${edits}|${stateKey(s)}`;
  if (other?.key !== key) other = { key, scene: buildScene(world, s, scene) };
  return other.scene;
}

// ---------- saved pictures ----------
interface Record1 {
  view: string;
  state: State;
  optics?: Options["optics"];
  negative?: string;
  style: Style;
  print: string;
  width: number;
  height: number;
  samples: number;
  seconds: number;
  made: string;
  links: Link[];
}
/** Raw light kept beside the pictures, so a change on the light desk only has to develop it again. */
interface Light1 {
  print: string;
  samples: number;
  fine: number;
  megabytes: number;
  seconds: number;
}
const stored = <T>(name: string) =>
  fetch(`${studio}/file?folder=renders&name=${name}`)
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({})) as Promise<Record<string, T>>;
const [pictures, lights] = await Promise.all([stored<Record1>("pictures.json"), stored<Light1>("light.json")]);
function fileName(v: string, s: State, style: Style) {
  // Lab pictures saved before the texture switch have no such key.
  const { textures, ...rest } = s;
  const key = isLab ? print(stateKey(textures ? s : rest)) : stateKey(s) || "start";
  return `${v}@${key}.${style}.png`;
}
const print = (s: string) => {
  let a = 0xdeadbeef,
    b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
};
const prints = new Map<string, string>(),
  known = (key: string, make: () => string) => {
    let p = prints.get(key);
    if (!p) prints.set(key, (p = make()));
    return p;
  };
const GEOMETRY = print(SHAPES + SOLIDS + CONTOUR);
/** Changes when the light in a picture would. */
const lightPrint = (v: string, s: State, style: Style) =>
  known(`${edits}|${v}|${stateKey(s)}|${style}`, () =>
    print(
      JSON.stringify([
        known(`${edits}|${stateKey(s)}`, () => print(sceneIn(s).print)),
        camOf(world.views[v]!),
        world.picture,
        style === "classic" ? 1 : FINE,
        gpu.print(style),
        style === "cinematic" && [GEOMETRY, lensKey(optics(v, s))],
      ])
    )
  );
/** Changes when the picture would: the light, the desk or the film. It goes by the saved desk, not by sliders you're still trying out. */
const printOf = (v: string, s: State, style: Style) =>
  print(
    JSON.stringify([
      lightPrint(v, s, style),
      mix(v, s, undefined, world.desk ?? blankDesk),
      world.exposure,
      gpu.film(),
      style === "cinematic" && optics(v, s),
    ])
  );
function progress(v: string, style: Style) {
  const all = route.pictures.filter((p) => p.view === v),
    got = all.map((p) => pictures[fileName(v, p.state, style)]);
  return got.every((g) => !g)
    ? ""
    : got.every((g, i) => g?.print === printOf(v, all[i]!.state, style))
      ? "done"
      : "old";
}
const save = (folder: string, name: string, data: Blob | string) =>
  fetch(`${studio}/file?folder=${folder}&name=${encodeURIComponent(name)}`, { method: "POST", body: data }).then((r) =>
    r.json()
  ) as Promise<{ path: string }>;
function showStill() {
  const style = mode === "classic" ? "classic" : "cinematic",
    name = view && fileName(view, state, style),
    on = play && useStills && !!name && !!pictures[name];
  still.hidden = !on;
  if (on)
    still.src = `${studio}/file?folder=renders&name=${encodeURIComponent(name)}&t=${encodeURIComponent(pictures[name]!.made)}`;
}

/** One trace. Every state in it has the same light, and differs only in how the layers are mixed. */
interface Job {
  view: string;
  states: State[];
  style: Style;
  samples: number;
  /** Trace it even if the saved light is still good. */ again?: boolean;
}
let jobs: Job[] = [],
  job: (Job & { n: number; began: number; doing: string }) | undefined,
  total = 0;
function queue(next: Job[]) {
  jobs.push(...next);
  total += next.length;
  if (!job) void work();
  draw();
}
async function work() {
  while (jobs.length) {
    const j = { ...jobs.shift()!, n: 0, began: performance.now(), doing: "" };
    job = j;
    foot();
    try {
      await ready();
      await make(j);
    } catch (e) {
      if (e instanceof Stale) jobs.unshift(j);
      else fail(e);
    }
    job = undefined;
    draw();
  }
  total = 0;
  draw();
}
async function make(j: NonNullable<typeof job>) {
  // Everything about the picture is fixed here, so you can keep editing while it renders.
  const { view: id, style } = j,
    v = world.views[id]!,
    [w, hh] = world.picture,
    { exposure } = world,
    made = lightPrint(id, j.states[0]!, style),
    name = isLab ? `${id}@${made}.${style}.exr` : fileName(id, j.states[0]!, style).replace(/png$/, "exr");
  const each = j.states.map((state) => ({
      state,
      optics: optics(id, state),
      print: printOf(id, state, style),
      gain: mix(id, state, undefined, world.desk ?? blankDesk),
      file: fileName(id, state, style),
    })),
    say = (what: string) => {
      j.doing = what;
      foot();
    };
  const old = lights[name],
    kept = !j.again && old?.print === made && old.samples >= j.samples;
  if (!kept && style === "cinematic") say("carving its stone");
  const s = kept || style === "classic" ? sceneIn(j.states[0]!) : await closeUp(j.states[0]!, camOf(v), w);
  say("");
  gpu.hold(s);
  let n: Negative | undefined;
  try {
    if (kept) {
      say("loading its light");
      n = await loadLight(name);
    }
    if (!n) {
      n = await gpu.expose(
        s,
        camOf(v),
        style,
        w,
        hh,
        { exposure, optics: each[0]!.optics },
        {
          samples: j.samples,
          fine: FINE,
          each: (k) => {
            j.n = k;
            if (k % 4 === 0) foot();
            return total > 0;
          },
        }
      );
      if (!n) return;
      say("saving its light");
      const bytes = await saveLight(name, n, { view: id, style, samples: j.samples });
      lights[name] = {
        print: made,
        samples: j.samples,
        fine: n.fine,
        megabytes: round(bytes / 1e6, 1),
        seconds: round((performance.now() - j.began) / 1000, 1),
      };
      await save("renders", "light.json", JSON.stringify(lights, null, 1));
    }
    say("developing");
    const spots = await areas(s, v, w, hh);
    for (const p of each) {
      await save("renders", p.file, await gpu.develop(n, style, { exposure, gain: p.gain, optics: p.optics }));
      await save("renders", p.file.replace(/\.\w+\.png$/, ".areas.png"), spots);
      pictures[p.file] = {
        view: id,
        state: p.state,
        ...(isLab && { negative: name, optics: style === "cinematic" ? p.optics : undefined }),
        style,
        print: p.print,
        width: w,
        height: hh,
        samples: lights[name]!.samples,
        seconds: round((performance.now() - j.began) / 1000, 1),
        made: new Date().toISOString(),
        links: v.links,
      };
    }
    await save("renders", "pictures.json", JSON.stringify(pictures, null, 1));
  } finally {
    n?.destroy();
    gpu.drop(s);
  }
}
async function saveLight(name: string, n: Negative, note: unknown) {
  const head = new TextEncoder().encode(
      JSON.stringify({ w: n.w, h: n.h, layers: n.layers, note: { ...(note as object), fine: n.fine } })
    ),
    size = new Uint8Array(new Uint32Array([head.length]).buffer);
  const r = (await fetch(`${studio}/negative?name=${encodeURIComponent(name)}`, {
    method: "POST",
    body: new Blob([size, head, await gpu.pack(n)]),
  }).then((r) => r.json())) as { bytes?: number; error?: string };
  if (!r.bytes) throw new Error(`The light of this picture couldn't be saved. ${r.error ?? ""}`);
  return r.bytes;
}
async function loadLight(name: string) {
  const r = await fetch(`${studio}/negative?name=${encodeURIComponent(name)}`);
  if (!r.ok) return;
  const all = new Uint8Array(await r.arrayBuffer()),
    head = new DataView(all.buffer).getUint32(0, true),
    p = JSON.parse(new TextDecoder().decode(all.subarray(4, 4 + head))) as {
      w: number;
      h: number;
      layers: string[];
      note: { fine: number };
    };
  return gpu.unpack(p.w, p.h, p.note.fine, p.layers, all.subarray(4 + head));
}
/** Samples for a finished picture. Cleaned, 48 come as close to a very long trace as 96 uncleaned ones. */
const finished = (style: Style) => (style === "cinematic" ? 48 : MAX.classic);
/** Every picture a player can reach, or only some views. States that share their light share a job. */
function plan(
  style: Style,
  {
    views,
    samples = finished(style),
    again = false,
    all = false,
  }: {
    views?: string[];
    samples?: number;
    again?: boolean;
    /** Also the ones that are up to date. */ all?: boolean;
  } = {}
) {
  const list = new Map<string, Job>();
  for (const p of route.pictures) {
    if (views && !views.includes(p.view)) continue;
    const key = `${p.view}|${lightPrint(p.view, p.state, style)}`,
      j = list.get(key);
    if (j) j.states.push(p.state);
    else list.set(key, { view: p.view, states: [p.state], style, samples, again });
  }
  return [...list.values()].filter(
    (j) =>
      all ||
      again ||
      j.states.some((s) => {
        const p = pictures[fileName(j.view, s, style)];
        return p?.print !== printOf(j.view, s, style) || p.samples < samples;
      })
  );
}

// ---------- what is under the pointer ----------
const matches = (pattern: string, id: string) =>
  pattern.endsWith("*") ? id.startsWith(pattern.slice(0, -1)) : pattern === id;
function rayAt(c: Camera, x: number, y: number): V3 {
  const { right, up, fwd } = axes(c),
    k = 18 / c.lens;
  return add(fwd, add(scale(right, (x * 2 - 1) * k), scale(up, ((1 - y * 2) * k * 9) / 16)));
}
/** Moves a camera, without turning it, until these points just fill the picture. */
function framed(points: V3[], c: Camera): Camera {
  const { right, up, fwd } = axes(c),
    k = (18 / c.lens) * 0.94;
  let l = -Infinity,
    r = -Infinity,
    b = -Infinity,
    t = -Infinity;
  for (const p of points) {
    const x = dot(p, right),
      y = dot(p, up),
      z = dot(p, fwd);
    r = Math.max(r, x - k * z);
    l = Math.max(l, -x - k * z);
    t = Math.max(t, y - ((k * 9) / 16) * z);
    b = Math.max(b, -y - ((k * 9) / 16) * z);
  }
  return {
    ...c,
    at: add(
      scale(right, (r - l) / 2),
      add(scale(up, (t - b) / 2), scale(fwd, -Math.max((r + l) / (2 * k), (t + b) / ((2 * k * 9) / 16))))
    ),
  };
}
const corners = (things: { low: V3; high: V3 }[]) =>
  things.flatMap(({ low, high }) =>
    Array.from({ length: 8 }, (_, i): V3 => [
      i & 1 ? high[0] : low[0],
      i & 2 ? high[1] : low[1],
      i & 4 ? high[2] : low[2],
    ])
  );
/** A camera that sees most of an object, turned as little as possible from where the user was facing. */
function towards(t: { id: string; low: V3; high: V3 }, c: Camera): Camera {
  let best = c,
    most = -1;
  for (const pitch of [-10, -30, -55])
    for (const turn of [0, 30, -30, 60, -60, 90, -90, 130, -130, 180]) {
      const k = framed(corners([t]), { ...c, yaw: ((c.yaw + turn + 540) % 360) - 180, pitch });
      let n = 0;
      for (let i = 0; i < 49; i++)
        if (scene.pick(k.at, rayAt(k, ((i % 7) + 0.5) / 7, (Math.floor(i / 7) + 0.5) / 7))?.id === t.id) n++;
      if (n > most * 1.15) {
        most = n;
        best = k;
      }
    }
  return best;
}
/** Some objects away from the rest of the world, in clear air, with a lamp beside the camera to show their relief. */
async function apart(pattern: string, s: State, a: Look) {
  const things = sceneIn(s).things.filter((t) => matches(pattern, t.id));
  if (!things.length) throw new Error(`No object is called "${pattern}".`);
  let c = framed(corners(things), { at: [0, 0, 0], yaw: a.yaw ?? -35, pitch: a.pitch ?? -18, lens: a.lens ?? 50 });
  const { right, up, fwd } = axes(c),
    mid = scale(
      things.reduce<V3>((t, o) => add(t, add(o.low, o.high)), [0, 0, 0]),
      0.5 / things.length
    ),
    far = Math.hypot(...sub(c.at, mid));
  const key = {
      id: "lamp",
      at: add(mid, add(scale(right, -far * 1.1), add(scale(up, far * 0.7), scale(fwd, -far * 0.5)))),
      color: [1, 0.96, 0.9] as V3,
      power: far * far * 9,
      size: far * 0.12,
      hidden: true,
    },
    w: World = {
      ...world,
      lights: undefined,
      build: (st) => {
        const b = world.build(st);
        return {
          things: b.things.filter((t) => matches(pattern, t.id)),
          lamps: [key],
          sky: { ...b.sky, fog: 0, mist: undefined },
        };
      },
    };
  const made = buildScene(w, s),
    W = 320,
    H = 180,
    seen = await gpu.seen(made, c, W, H),
    points: V3[] = [];
  for (let i = 0; i < W * H; i++)
    if (seen[i * 4])
      points.push(
        add(c.at, scale(unit(rayAt(c, ((i % W) + 0.5) / W, (Math.floor(i / W) + 0.5) / H)), seen[i * 4 + 1]!))
      );
  if (points.length) c = framed(points, c);
  return { world: w, scene: made, camera: a.at ? { ...c, at: a.at } : c, things };
}
function linkAt(s: Scene, id: string, x: number, y: number) {
  const v = world.views[id]!,
    edge = edgeAt(x, y),
    hit = s.pick(v.at, rayAt(camOf(v), x, y));
  return (
    v.links.find((l) => "edge" in l && l.edge === edge) ??
    v.links.find((l) => "on" in l && hit && matches(l.on, hit.id))
  );
}
/** Links a player could never click, because their object is gone or out of sight. */
function unseen(s: Scene) {
  const out: string[] = [];
  for (const [id, v] of Object.entries(world.views)) {
    const ids = new Set<string>();
    for (let j = 0; j < 36; j++)
      for (let i = 0; i < 64; i++) {
        const hit = s.pick(v.at, rayAt(camOf(v), (i + 0.5) / 64, (j + 0.5) / 36));
        if (hit) ids.add(hit.id);
      }
    for (const l of v.links)
      if ("on" in l && ![...ids].some((t) => matches(l.on, t)))
        out.push(`"${id}" has a link on "${l.on}", but a player can't see that from there.`);
  }
  return out;
}
const edgeAt = (x: number, y: number) => (y > 0.9 ? "back" : x < 0.07 ? "left" : x > 0.93 ? "right" : "");
/** A picture of the same size whose red channel says which link each spot belongs to, for the finished game to read. */
async function areas(s: Scene, v: View, w: number, hh: number) {
  const seen = await gpu.seen(s, camOf(v), w, hh),
    c = new OffscreenCanvas(w, hh),
    x = c.getContext("2d")!,
    d = x.createImageData(w, hh),
    link = s.things.map((t) => v.links.findIndex((l) => "on" in l && matches(l.on, t.id)) + 1);
  for (let i = 0; i < w * hh; i++) {
    const edge = edgeAt(((i % w) + 0.5) / w, (Math.floor(i / w) + 0.5) / hh),
      who = seen[i * 4]!;
    d.data[i * 4] =
      (edge && v.links.findIndex((l) => "edge" in l && l.edge === edge) + 1) || (who ? link[who - 1]! : 0);
    d.data[i * 4 + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  return c.convertToBlob({ type: "image/png" });
}

// ---------- the screen ----------
type Target = ReturnType<typeof gpu.target> & { key?: string };
const targets: Partial<Record<string, Target>> = {};
/** What the screen shows now, so moving a slider can mix it again without tracing anything. */
let onScreen: { t: Target; a?: Negative; b?: Negative } | undefined;
function sized(name: string, w: number, hh: number) {
  const t = targets[name],
    n = name === "live" || name === "quick" ? 1 : scene.layers.length;
  if (t && t.w === w && t.h === hh && t.layers === n) return t;
  if (t) {
    if (onScreen?.t === t || name.startsWith("cinematic")) onScreen = undefined;
    t.destroy();
  }
  return (targets[name] = gpu.target(w, hh, n, name.startsWith("cinematic") ? 2 : 0) as Target);
}
let shown = "",
  last = "",
  speed = 0,
  moved = 0,
  updates = 0;
const sizeOf = (s: Style, k = 1): [number, number] =>
  s === "classic" && old ? [697, 392] : [Math.round(canvas.width * k), Math.round(canvas.height * k)];
/** Cleaning costs about as much as a sample, so it happens when the picture has changed enough to see. */
const due = (n: number) => (n <= 16 ? (n & (n - 1)) === 0 : n % (n <= 64 ? 16 : 32) === 0);
function remix() {
  if (!onScreen) return;
  const { t, a, b } = onScreen,
    o = options();
  gpu.show(t, a, b, gpu.context.getCurrentTexture().createView(), [canvas.width, canvas.height], o);
  if (old && a)
    void gpu.pickColors(t, a, o).then(() => {
      if (onScreen?.a === a)
        gpu.show(t, a, b, gpu.context.getCurrentTexture().createView(), [canvas.width, canvas.height], options());
    });
}
async function paint() {
  if (!scene || sheet || !still.hidden) return;
  const w = Math.min(1920, Math.round(frame.clientWidth * devicePixelRatio)),
    hh = Math.round((w * 9) / 16);
  if (!w) return;
  if (canvas.width !== w || canvas.height !== hh) {
    canvas.width = marks.width = w;
    canvas.height = marks.height = hh;
    shown = "";
  }
  const o = options(),
    where = () => JSON.stringify([cam, stamp, map?.cut, w, lensKey(optics(view, state))]),
    place = where(),
    halt = () => where() !== place,
    began = performance.now();
  if (!compare && !traced(mode) && !quick(mode)) {
    const look = JSON.stringify([place, mode, full, chosen, play, o.gain, o.exposure]);
    onScreen = undefined;
    if (look !== shown) {
      gpu.draw(sized("live", w, hh), gpu.context.getCurrentTexture().createView(), cam, mode, o);
      shown = look;
      updates++;
      await gpu.settled();
      speed = performance.now() - began;
      mark();
      foot();
    }
    last = place;
    return;
  }
  if (!compare && !traced(mode)) {
    const t = sized("quick", w, hh),
      look = JSON.stringify([place, mode, chosen, play, greys, o.gain, o.exposure]);
    onScreen = undefined;
    if (look !== shown) {
      shown = look;
      t.restart();
      gpu.calm(false);
      updates++;
    }
    last = place;
    if (t.n >= SMOOTH) return gpu.calm(true);
    if (!(await gpu.sample(t, scene, cam, mode, o, { rank: 0 }))) return;
    gpu.show(t, gpu.negativeOf(t, ["all"]), undefined, gpu.context.getCurrentTexture().createView(), [w, hh], {
      exposure: mode === "fullbright" ? 1 : o.exposure,
      greys,
    });
    if (t.n === 1) {
      speed = performance.now() - began;
      mark();
      foot();
    }
    return;
  }
  const styles: Style[] = compare ? ["classic", "cinematic"] : [mode as Style],
    key = place + old;
  const put = (t: Target[]) => {
    const a = styles[0] === "classic" ? t[0] : undefined,
      b = styles.at(-1) === "cinematic" ? t.at(-1) : undefined;
    onScreen = { t: t[0]!, a: a && gpu.negativeOf(a, scene.layers), b: b && gpu.negativeOf(b, scene.layers) };
    gpu.show(t[0]!, onScreen.a, onScreen.b, gpu.context.getCurrentTexture().createView(), [w, hh], options());
  };
  const colours = async (t: Target) => {
    if (old) await gpu.pickColors(t, gpu.negativeOf(t, scene.layers), o);
  };
  if (place !== last) {
    last = place;
    moved = performance.now();
    gpu.calm(false);
    const t = styles.map((s) => {
      const q = sized(`${s}.draft`, ...sizeOf(s, s === "classic" ? 0.5 : 0.34));
      q.restart();
      return q;
    });
    for (const [i, s] of styles.entries()) {
      await gpu.sample(t[i]!, scene, cam, s, o, { rank: 0 });
      if (s === "cinematic") await gpu.clean(t[i]!, { rank: 0 });
      else await colours(t[i]!);
    }
    put(t);
    shown = "";
    updates++;
    speed = performance.now() - began;
    mark();
    foot();
    return;
  }
  // The small quick picture gets a few more samples first. The full one takes over once it looks better.
  const draft = targets["cinematic.draft"];
  if (performance.now() - moved > 250) gpu.calm(true);
  if (
    styles.length === 1 &&
    styles[0] === "cinematic" &&
    draft?.cleaned &&
    draft.n < 8 &&
    !(targets.cinematic?.key === key && targets.cinematic.n)
  ) {
    if (await gpu.sample(draft, scene, cam, "cinematic", o, { rank: 0, stop: halt })) {
      if (due(draft.n) && (await gpu.clean(draft, { rank: 0, stop: halt }))) put([draft]);
      speed = performance.now() - began;
      foot();
    }
    return;
  }
  const t = styles.map((s) => {
      const q = sized(s, ...sizeOf(s));
      if (q.key !== key) {
        q.key = key;
        q.restart();
      }
      return q;
    }),
    next = styles
      .map((s, i) => [t[i]!.n / MAX[s], i] as const)
      .filter(([n]) => n < 1)
      .sort((a, b) => a[0] - b[0])[0],
    look = () =>
      JSON.stringify([
        key,
        mode,
        compare,
        split,
        greys,
        o.gain,
        o.exposure,
        o.optics,
        t.map((q, i) => (styles[i] === "cinematic" ? q.cleaned : q.n)),
      ]);
  if (next && performance.now() - moved > 90) {
    const i = next[1],
      q = t[i]!;
    if (!(await gpu.sample(q, scene, cam, styles[i]!, o, { stop: halt }))) {
      q.restart();
      q.key = "";
      return;
    }
    speed = performance.now() - began;
    if (styles[i] === "classic") {
      if ([1, 4, 16].includes(q.n)) await colours(q);
    } else if (q.n > 1 && due(q.n) && !(await gpu.clean(q, { stop: halt }))) return;
  }
  if (look() === shown || !t.every((q, i) => (styles[i] === "cinematic" ? q.cleaned : q.n))) return foot();
  put(t);
  shown = look();
  mark();
  foot();
}

/** Camera markers, links and names, drawn over the picture. */
function mark() {
  const x = marks.getContext("2d")!,
    W = marks.width,
    H = marks.height,
    k = W / frame.clientWidth;
  x.clearRect(0, 0, W, H);
  if ((play && !showLinks) || (!map && view && !showLinks)) return;
  const { right, up, fwd } = axes(cam),
    half = 18 / cam.lens,
    at = (p: V3) => {
      const e = sub(p, cam.at),
        d = e[0] * fwd[0] + e[1] * fwd[1] + e[2] * fwd[2];
      if (d < 0.05) return;
      return [
        (((e[0] * right[0] + e[1] * right[1]) / d / half) * W) / 2 + W / 2,
        H / 2 - (((e[0] * up[0] + e[1] * up[1] + e[2] * up[2]) / d / half) * W) / 2,
        d,
      ] as const;
    };
  if (showLinks && view && !map) {
    const here = world.views[view]!;
    x.font = `${12 * k}px system-ui`;
    const n = 64,
      m = 36,
      seen = new Map<Link, [number, number, number]>();
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const l = linkAt(scene, view, (i + 0.5) / n, (j + 0.5) / m);
        if (!l) continue;
        x.fillStyle = `hsl(${here.links.indexOf(l) * 67 + 20} 80% 60% / .28)`;
        x.fillRect((i * W) / n, (j * H) / m, W / n + 1, H / m + 1);
        const s = seen.get(l) ?? [0, 0, 0];
        s[0] += i + 0.5;
        s[1] += j + 0.5;
        s[2]++;
        seen.set(l, s);
      }
    for (const [l, s] of seen)
      tag(
        x,
        "to" in l ? (world.views[l.to]?.title ?? l.to) : l.says,
        ((s[0] / s[2]) * W) / n,
        ((s[1] / s[2]) * H) / m,
        k
      );
    return;
  }
  for (const [id, v] of Object.entries(world.views)) {
    const p = at(v.at);
    if (!p) continue;
    const c = axes(camOf(v)),
      reach = map ? 2.2 : 1.1,
      a = 18 / v.lens,
      tip = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([i, j]) =>
        at(add(v.at, scale(add(c.fwd, add(scale(c.right, i! * a), scale(c.up, (j! * a * 9) / 16))), reach)))
      ),
      on = id === (map?.view ?? view);
    for (const l of v.links)
      if (map && "to" in l && world.views[l.to]) {
        const q = at(world.views[l.to]!.at);
        if (q) {
          x.strokeStyle = "#ffffff38";
          x.lineWidth = k;
          x.beginPath();
          x.moveTo(p[0], p[1]);
          x.lineTo(q[0], q[1]);
          x.stroke();
        }
      }
    x.strokeStyle = on ? "#ffb366" : "#f2efe8";
    x.fillStyle = on ? "#ffb36644" : "#f2efe822";
    x.lineWidth = 1.5 * k;
    if (tip.every((t) => t)) {
      x.beginPath();
      tip.forEach((t, i) => {
        x.moveTo(p[0], p[1]);
        x.lineTo(t![0], t![1]);
        const u = tip[(i + 1) % 4]!;
        x.lineTo(u[0], u[1]);
      });
      x.stroke();
      x.beginPath();
      tip.forEach((t, i) => (i ? x.lineTo(t![0], t![1]) : x.moveTo(t![0], t![1])));
      x.fill();
    }
    x.fillStyle = on ? "#ffb366" : "#f2efe8";
    x.beginPath();
    x.arc(p[0], p[1], 4 * k, 0, 7);
    x.fill();
    tag(x, v.title, p[0], p[1] + 16 * k, k);
  }
}
function tag(x: CanvasRenderingContext2D, text: string, px: number, py: number, k: number) {
  x.font = `${12 * k}px "Segoe UI", system-ui`;
  x.textAlign = "center";
  x.textBaseline = "middle";
  const w = x.measureText(text).width;
  x.fillStyle = "#000b";
  x.beginPath();
  x.roundRect(px - w / 2 - 6 * k, py - 10 * k, w + 12 * k, 20 * k, 5 * k);
  x.fill();
  x.fillStyle = "#fff";
  x.fillText(text, px, py);
}

// ---------- moving around ----------
const keys = new Set<string>();
let drag: { x: number; y: number; far: boolean } | undefined,
  pace = 4,
  hover = "";
const free = () => {
  if (view && !map) {
    view = undefined;
    draw();
  }
};
function fly(dt: number) {
  if (!keys.size || play || sheet) return;
  const { right, fwd } = axes(cam),
    v: V3 = [0, 0, 0],
    push = (d: V3, k: number) => {
      v[0] += d[0] * k;
      v[1] += d[1] * k;
      v[2] += d[2] * k;
    },
    on = (k: string) => (keys.has(k) ? 1 : 0);
  if (map) push([on("d") - on("a"), on("w") - on("s"), 0], cam.at[2] * 0.8);
  else {
    push(fwd, on("w") - on("s"));
    push(right, on("d") - on("a"));
    push([0, 0, 1], on("e") - on("q"));
  }
  if (v.some(Boolean)) {
    free();
    cam = { ...cam, at: add(cam.at, scale(v, dt * (map ? 1 : pace * (keys.has("shift") ? 5 : 1)))) };
  }
}
addEventListener("keydown", (e) => {
  if (
    e.target instanceof HTMLSelectElement ||
    (e.target instanceof HTMLInputElement && e.target.type !== "checkbox" && e.target.type !== "range") ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey
  )
    return;
  const k = e.key.toLowerCase();
  if (k === "tab" && document.activeElement === document.body) {
    e.preventDefault();
    return setMode(mode === "classic" ? "cinematic" : "classic");
  }
  if (k === "escape") {
    if (play) togglePlay();
    else if (map) toggleMap();
    else if (sheet) toggleSheet();
    return;
  }
  if (k >= "1" && k <= "6") return setMode(MODES[+k - 1]!);
  if (k === "m") return toggleMap();
  if (k === "v") return toggleSheet();
  if (k === "p") return togglePlay();
  if (k === "c") {
    compare = !compare;
    return draw();
  }
  if (k === "g") {
    greys = !greys;
    keep();
    return draw();
  }
  if (k === "r" && !e.repeat) {
    forgetShapes();
    return load(world);
  }
  if (k === "f" && !e.repeat) return void shot();
  keys.add(k);
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => keys.clear());
const spot = (e: PointerEvent | WheelEvent) => {
  const b = frame.getBoundingClientRect();
  return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height] as const;
};
frame.addEventListener("pointerdown", (e) => {
  if (e.target === splitter) return;
  (document.activeElement as HTMLElement)?.blur();
  drag = { x: e.clientX, y: e.clientY, far: false };
  frame.setPointerCapture(e.pointerId);
});
frame.addEventListener("pointermove", (e) => {
  const [x, y] = spot(e);
  if (drag && !play) {
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.far && Math.hypot(dx, dy) < 4) return;
    drag.far = true;
    drag.x = e.clientX;
    drag.y = e.clientY;
    free();
    const k = 36 / cam.lens / frame.clientWidth;
    cam = map
      ? { ...cam, at: [cam.at[0] - dx * k * cam.at[2], cam.at[1] + dy * k * cam.at[2], cam.at[2]] }
      : { ...cam, yaw: cam.yaw + dx * k * 57.3, pitch: Math.max(-89, Math.min(89, cam.pitch + dy * k * 57.3)) };
    side();
    return;
  }
  if (!scene) return;
  if (play && view) {
    const l = linkAt(scene, view, x, y);
    frame.style.cursor = l ? "pointer" : "default";
    caption.hidden = !l || !showLinks;
    if (l) caption.textContent = "to" in l ? (world.views[l.to]?.title ?? l.to) : l.says;
    return;
  }
  const hit = scene.pick(cam.at, rayAt(cam, x, y));
  frame.style.cursor = "crosshair";
  const text = hit
    ? `${hit.id}, ${hit.distance.toFixed(1)} m away, at ${hit.at.map((v) => v.toFixed(1)).join(", ")}`
    : "";
  if (text !== hover) {
    hover = text;
    foot();
  }
});
frame.addEventListener("pointerup", (e) => {
  const d = drag;
  drag = undefined;
  if (!d || d.far) return keep();
  const [x, y] = spot(e);
  if (play && view) {
    const l = linkAt(scene, view, x, y);
    if (!l) return;
    return "to" in l ? go(l.to) : go(view, l.does(state));
  }
  if (map) {
    const near = Object.entries(world.views)
      .map(([id, v]) => {
        const q = ((cam.at[2] - v.at[2]) * 18) / cam.lens;
        return [
          id,
          Math.hypot(((v.at[0] - cam.at[0]) / q + 1) / 2 - x, (1 - (((v.at[1] - cam.at[1]) / q) * 16) / 9) / 2 - y),
        ] as const;
      })
      .sort((a, b) => a[1] - b[1])[0];
    if (near && near[1] < 0.03) return go(near[0]);
  }
  const hit = scene.pick(cam.at, rayAt(cam, x, y));
  chosen = hit?.id === chosen ? "" : (hit?.id ?? "");
  draw();
});
frame.addEventListener(
  "wheel",
  (e) => {
    if (play) return;
    e.preventDefault();
    const k = Math.exp(e.deltaY * 0.0012);
    if (map) cam = { ...cam, at: [cam.at[0], cam.at[1], Math.max(4, Math.min(3000, cam.at[2] * k))] };
    else if (e.shiftKey) pace = Math.max(0.3, Math.min(200, pace / k));
    else {
      free();
      cam = { ...cam, lens: Math.max(10, Math.min(300, cam.lens / k)) };
    }
    side();
  },
  { passive: false }
);
const reference = h("img", { id: "reference", alt: "", hidden: true });
if (isLab) marks.before(reference);
let pinned: { view: string; camera: string; mode: Mode; url: string } | undefined,
  pinning = false;
async function pin() {
  if (pinned) {
    URL.revokeObjectURL(pinned.url);
    pinned = undefined;
    reference.removeAttribute("src");
    draw();
    return;
  }
  if (!view || pinning || making || compare || map || play || sheet) return;
  const id = view,
    camera = JSON.stringify(cam),
    style = mode;
  pinning = true;
  try {
    draw();
    const blob = await gpu.picture(scene, cam, style, ...world.picture, options({ chosen: 0 }), {
      samples: style === "cinematic" ? 48 : undefined,
    });
    if (!blob) return;
    pinned = { view: id, camera, mode: style, url: URL.createObjectURL(blob) };
    reference.src = pinned.url;
    split = 0.5;
  } finally {
    pinning = false;
    draw();
  }
}
function placeSplit() {
  const active =
    pinned && pinned.view === view && pinned.camera === JSON.stringify(cam) && !compare && !map && !play && !sheet;
  reference.hidden = !active;
  reference.style.clipPath = `inset(0 ${100 - split * 100}% 0 0)`;
  splitter.hidden = !compare && !active;
  splitter.style.left = `${split * 100}%`;
  splitter.setAttribute("aria-valuenow", String(Math.round(split * 100)));
}
splitter.tabIndex = 0;
splitter.setAttribute("role", "slider");
splitter.setAttribute("aria-label", "Comparison divider");
splitter.setAttribute("aria-valuemin", "2");
splitter.setAttribute("aria-valuemax", "98");
splitter.addEventListener("keydown", (e) => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  e.preventDefault();
  split = Math.max(0.02, Math.min(0.98, split + (e.key === "ArrowLeft" ? -0.02 : 0.02)));
  placeSplit();
});
splitter.addEventListener("pointerdown", (e) => {
  splitter.setPointerCapture(e.pointerId);
  splitter.onpointermove = (m) => {
    split = Math.max(0.02, Math.min(0.98, spot(m)[0]));
    placeSplit();
  };
  splitter.onpointerup = () => {
    splitter.onpointermove = null;
  };
});

const setMode = (m: Mode) => {
  mode = m;
  compare = false;
  keep();
  draw();
  showStill();
  if (sheet) void fillSheet();
};
function toggleMap() {
  if (map) {
    cam = map.back;
    view = map.view;
    map = undefined;
  } else {
    const p = Object.values(world.views).map((v) => v.at),
      mid = [0, 1].map((k) => (Math.min(...p.map((v) => v[k]!)) + Math.max(...p.map((v) => v[k]!))) / 2);
    map = { cut: isLab ? 2.5 : 6, back: cam, view };
    if (traced(mode)) mode = "grey";
    compare = play = false;
    full = false;
    cam = { at: [mid[0]!, mid[1]! + 3, 34], yaw: 0, pitch: -89.99, lens: 30 };
  }
  if (sheet) {
    sheet = false;
    sheetBox.hidden = true;
  }
  draw();
}
function togglePlay() {
  play = !play;
  if (play) {
    chosen = "";
    go(view ?? map?.view ?? world.start.view);
  }
  draw();
  showStill();
}
function toggleSheet() {
  sheet = !sheet;
  sheetBox.hidden = !sheet;
  if (sheet) {
    play = false;
    if (map) {
      cam = map.back;
      view = map.view;
      map = undefined;
    }
    void fillSheet();
  }
  draw();
}
let filling = 0;
async function fillSheet() {
  const turn = ++filling,
    cells = Object.entries(world.views).map(([id, v]) => {
      const img = h("i");
      const b = h("button", { onclick: () => go(id) }, img, h("span", {}, v.title));
      return { id, v, b, img: img as HTMLElement };
    });
  sheetBox.replaceChildren(...cells.map((c) => c.b));
  for (const c of cells) {
    const blob = await gpu.picture(
      scene,
      camOf(c.v),
      mode,
      640,
      360,
      options({ cut: undefined, chosen: 0, optics: optics(c.id, state), gain: mix(c.id, state) }),
      { samples: mode === "cinematic" ? 32 : 4 }
    );
    if (turn !== filling || !blob) return;
    c.img.replaceWith(h("img", { src: URL.createObjectURL(blob), alt: c.v.title }));
  }
}
/** Keeps what's on the screen, with its exact camera, in the shots folder for the agent to pick up. */
async function shot() {
  const name = `shot-${new Date().toISOString().replace(/[:.]/g, "-")}`,
    o = options({ chosen: 0 });
  const meta = {
    camera: { ...cam },
    view,
    mode,
    state,
    optics: mode === "cinematic" ? o.optics : undefined,
    exposure: o.exposure,
    lights: Object.fromEntries(scene.layers.map((key, i) => [key, o.gain?.[i]])),
    hdri: scene.sky.hdri,
  };
  const blob = await gpu.picture(scene, meta.camera, mode, 1280, 720, o, {
    samples: mode === "cinematic" ? 128 : undefined,
  });
  if (!blob) return;
  await save("shots", `${name}.json`, JSON.stringify(meta, mapSignature, 1));
  const r = await save("shots", `${name}.png`, blob);
  note = `Saved ${r.path}`;
  foot();
}

// ---------- panels ----------
let note = "";
const round = (v: number, d = 2) => +v.toFixed(d);
function foot() {
  if (!scene) return;
  const t = compare ? undefined : targets[mode];
  $("foot").replaceChildren(
    h(
      "span",
      {},
      traced(mode) || compare
        ? `${speed.toFixed(0)} ms a pass${t ? `, ${t.n} of ${MAX[mode as Style]}` : ""}${unsaved ? ", lights not kept yet" : ""}`
        : `${speed.toFixed(1)} ms a frame`
    ),
    h("span", {}, `${(scene.tris / 1e6).toFixed(2)} million triangles`),
    making ? h("span", { className: "job" }, `Making shapes, ${making.left} of ${making.total} left`) : "",
    job
      ? h(
          "span",
          { className: "job" },
          `Rendering ${total - jobs.length} of ${total}: ${world.views[job.view]?.title}, ${NAMES[job.style]}, ${job.doing || `${Math.round((job.n / job.samples) * 100)}%`}`
        )
      : h("span", {}, hover || note),
    job
      ? h(
          "button",
          {
            onclick: () => {
              jobs = [];
              total = 0;
              draw();
            },
          },
          "Stop"
        )
      : ""
  );
}
function lightDesk() {
  const v = view && !map ? view : undefined;
  return deskPanel({
    desk,
    layers: scene.layers,
    view: v,
    viewTitle: v && world.views[v]!.title,
    alone,
    unsaved,
    solo,
    solos(l) {
      solo = solo === l ? "" : l;
      side();
      remix();
      shown = "";
    },
    change(d) {
      desk = d;
      unsaved = true;
      remix();
      foot();
    },
    setAlone(on) {
      alone = on;
      side();
    },
    keep: () => void keepDesk().catch(fail),
    reset() {
      desk = world.desk ?? blankDesk;
      unsaved = false;
      draw();
    },
  });
}
/** The saved file comes back as a change to the world, which marks the pictures it affects as out of date. */
async function keepDesk() {
  world = { ...world, desk };
  unsaved = false;
  edits++;
  await saveDesk(desk);
  draw();
}
function side() {
  const v = view ? world.views[view] : undefined,
    t = scene.things.find((t) => t.id === chosen),
    row = (k: string, d: string) => [h("dt", {}, k), h("dd", {}, d)],
    code = `at: [${cam.at.map((n) => round(n)).join(", ")}], yaw: ${round(cam.yaw, 1)}, pitch: ${round(cam.pitch, 1)}, lens: ${round(cam.lens, 0)}`;
  $("right").replaceChildren(
    h(
      "section",
      {},
      h("h2", {}, map ? "Map" : v ? v.title : "Free camera"),
      h(
        "dl",
        { className: "rows" },
        ...row("Position", cam.at.map((n) => n.toFixed(2)).join(", ")),
        ...row("Turn, tilt", `${cam.yaw.toFixed(1)}°, ${cam.pitch.toFixed(1)}°`),
        ...row("Lens", `${cam.lens.toFixed(0)} mm`)
      ),
      h(
        "div",
        { className: "stack", style: "margin-top:10px" },
        map
          ? h(
              "label",
              {},
              `Cut at ${map.cut} m`,
              h("input", {
                type: "range",
                min: 0,
                max: 20,
                step: 0.5,
                value: map.cut,
                oninput: (e: Event) => {
                  map!.cut = +(e.target as HTMLInputElement).value;
                  side();
                },
              })
            )
          : h("button", { onclick: () => void shot() }, "Save this shot"),
        !map &&
          h(
            "button",
            {
              onclick: () => {
                void navigator.clipboard.writeText(code);
                note = "Copied";
                foot();
              },
            },
            "Copy camera"
          )
      )
    ),
    isLab && !map && !play && !sheet
      ? h(
          "section",
          { className: "stack" },
          v?.note && h("p", {}, v.note),
          pinned &&
            h(
              "p",
              { className: "soft" },
              pinned.view === view && pinned.camera === JSON.stringify(cam) && !compare
                ? `Left · ${NAMES[pinned.mode]} reference. Drag the divider to compare.`
                : `Reference saved for ${world.views[pinned.view]?.title ?? pinned.view}.`
            ),
          h(
            "button",
            { disabled: pinning || (!pinned && (!v || compare || !!making)), onclick: () => void pin().catch(fail) },
            pinning ? "Capturing…" : pinned ? "Clear reference" : "Pin reference"
          )
        )
      : "",
    isLab && !map && !play && !sheet ? lensPanel(state, optics(view, state) ?? {}, switches) : "",
    map ? "" : lightDesk(),
    v && !map
      ? h(
          "section",
          {},
          h("h2", {}, "Leads to"),
          h(
            "ul",
            {},
            ...v.links.map((l) =>
              h(
                "li",
                {},
                `${"on" in l ? l.on.replace(".*", "s") : `${l.edge} edge`} → ${"to" in l ? (world.views[l.to]?.title ?? l.to) : l.says}`
              )
            )
          )
        )
      : "",
    h(
      "section",
      {},
      h("h2", {}, t ? t.id : "Object"),
      t
        ? h(
            "div",
            {},
            h(
              "dl",
              { className: "rows" },
              ...row("Material", t.material),
              ...row("Triangles", t.tris.toLocaleString("en")),
              ...row(
                "Size",
                sub(t.high, t.low)
                  .map((n) => n.toFixed(1))
                  .join(" × ") + " m"
              )
            ),
            h(
              "div",
              { className: "stack", style: "margin-top:10px" },
              h(
                "button",
                {
                  onclick: () => {
                    free();
                    cam = towards(t, cam);
                    draw();
                  },
                },
                "Go to it"
              )
            )
          )
        : h("p", { className: "soft" }, "Click one to see what it is.")
    ),
    h(
      "section",
      {},
      h("h2", {}, "Check"),
      trouble ? h("p", { className: "bad", role: "alert" }, trouble) : "",
      route.problems.length
        ? h("ul", {}, ...route.problems.map((p) => h("li", { className: "bad" }, p)))
        : h("p", { className: "soft" }, `A player can reach ${route.pictures.length} pictures. No dead ends.`)
    ),
    h(
      "section",
      { className: "soft", style: "margin-top:auto" },
      h("h2", {}, "Keys"),
      h(
        "p",
        {},
        "Drag to look. W A S D, Q and E to move, Shift for faster. Scroll to zoom. Tab swaps 1997 and Cinematic."
      )
    )
  );
}
let changingStudy = false;
async function switches(next: State) {
  if (labMaps && next.study !== state.study) {
    if (changingStudy || job || pinning) return;
    changingStudy = true;
    draw();
    try {
      await labMaps.prepareStudy(world, next.study, state.study);
    } catch (error) {
      changingStudy = false;
      return fail(error);
    }
    changingStudy = false;
    return go("study", next);
  }
  state = next;
  load(world);
  keep();
  showStill();
}
function changeLevel() {
  if (unsaved) {
    note = "Keep or undo your light changes before switching levels.";
    foot();
    return;
  }
  keep();
  location.assign(isLab ? "/" : "/?level=lab");
}
function draw() {
  if (!scene) {
    $("right").replaceChildren(
      trouble
        ? h("p", { className: "bad", role: "alert" }, trouble)
        : h("p", {}, making ? `Making the world, ${making.left} of ${making.total} shapes left` : "Making the world")
    );
    return;
  }
  const press = (label: string, on: boolean, onclick: () => void, title = "") =>
      h("button", { "aria-pressed": on, onclick, title }, label),
    check = (label: string, on: boolean, change: (v: boolean) => void) =>
      h(
        "label",
        {},
        label,
        h("input", {
          type: "checkbox",
          checked: on,
          onchange: (e: Event) => change((e.target as HTMLInputElement).checked),
        })
      );
  const controls = isLab
    ? []
    : Object.entries(state).map(([k, v]) =>
        typeof v === "boolean"
          ? check(k[0]!.toUpperCase() + k.slice(1), v, (on) => switches({ ...state, [k]: on }))
          : h("label", {}, k, h("span", {}, String(v)))
      );
  $("left").replaceChildren(
    h(
      "div",
      { className: "stack" },
      h("h1", {}, world.title),
      h("button", { onclick: changeLevel, disabled: !!job || pinning }, isLab ? "Back to Adventure" : "Open render lab")
    ),
    h(
      "div",
      { className: "stack" },
      press(play ? "Stop playing" : "Play", play, togglePlay, "P"),
      press("Map", !!map, toggleMap, "M"),
      press("All views", sheet, toggleSheet, "V")
    ),
    isLab ? labSwitches(state, world.start.state, switches, changingStudy || !!job || !!pinning) : "",
    ...world.chapters.map((c) =>
      h(
        "section",
        {},
        h("h2", {}, c.title),
        h(
          "div",
          { className: "views" },
          ...Object.entries(world.views)
            .filter(([, v]) => v.chapter === c.id)
            .map(([id, v]) =>
              h(
                "button",
                { "aria-current": id === view && !map, onclick: () => go(id) },
                h("b", {}, v.title),
                ...(["classic", "cinematic"] as const).map((s) => {
                  const p = progress(id, s);
                  return h("span", {
                    className: `dot ${p}`,
                    title: `${NAMES[s]}: ${p === "done" ? "rendered" : p === "old" ? "out of date" : "not rendered"}`,
                  });
                })
              )
            )
        )
      )
    ),
    isLab ? "" : h("section", { className: "stack" }, h("h2", {}, "World state"), ...controls),
    h(
      "section",
      { className: "stack" },
      h("h2", {}, "Show"),
      check("Link areas", showLinks, (v) => {
        showLinks = v;
        shown = "";
        mark();
        draw();
      }),
      check("Saved pictures in Play", useStills, (v) => {
        useStills = v;
        showStill();
      }),
      check("1997 at 392 lines, 256 colours", old, (v) => {
        old = v;
        keep();
        draw();
      }),
      h(
        "label",
        { title: "G" },
        "Five greys",
        h("input", {
          type: "checkbox",
          checked: greys,
          onchange: (e: Event) => {
            greys = (e.target as HTMLInputElement).checked;
            keep();
            draw();
          },
        })
      ),
      check("Full detail in wire and grey", full, (v) => {
        full = v;
        draw();
      })
    )
  );
  $("bar").replaceChildren(
    h(
      "div",
      { className: "group", role: "group", "aria-label": "How to draw it" },
      ...MODES.map((m, i) => press(NAMES[m], !compare && m === mode, () => setMode(m), String(i + 1)))
    ),
    press(
      "Compare",
      compare,
      () => {
        compare = !compare;
        sheet = false;
        sheetBox.hidden = true;
        draw();
      },
      "C"
    ),
    h(
      "button",
      {
        className: "push",
        disabled: !view || !!map,
        onclick: () => queue(plan(mode === "classic" ? "classic" : "cinematic", { views: [view!], all: true })),
      },
      "Render this view"
    ),
    h(
      "button",
      {
        onclick: () => {
          const all = [...plan("classic"), ...plan("cinematic")];
          if (!all.length) {
            note = "Every picture is up to date";
            return foot();
          }
          queue(all);
        },
      },
      "Render what's out of date"
    )
  );
  placeSplit();
  if (!play) caption.hidden = true;
  shown = "";
  side();
  foot();
  mark();
}

// ---------- the agent's side ----------
const page = Math.random().toString(36).slice(2),
  sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const base64 = async (b: Blob) => {
  const a = new Uint8Array(await b.arrayBuffer());
  let s = "";
  for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768));
  return btoa(s);
};
type Look = Partial<Camera> & {
  view?: string;
  mode?: Mode;
  state?: State;
  width?: number;
  samples?: number;
  cut?: number;
  full?: boolean;
  old?: boolean;
  highlight?: string;
  proof?: number;
  fine?: boolean;
  lights?: Levels;
  greys?: boolean;
  raw?: boolean;
  object?: string;
};
const inState = (s?: State) => sceneIn({ ...state, ...s });
const camFor = (a: Look): Camera => {
  const v = a.view ? world.views[a.view] : undefined;
  if (a.view && !v) throw new Error(`There is no view called "${a.view}".`);
  return {
    ...(v ? camOf(v) : (map?.back ?? cam)),
    ...Object.fromEntries(
      (["at", "yaw", "pitch", "lens"] as const).filter((k) => a[k] !== undefined).map((k) => [k, a[k]])
    ),
  };
};
const mixFor = (a: Look) => {
  for (const l of Object.keys(a.lights ?? {}))
    if (!scene.layers.includes(l)) throw new Error(`The light desk has no "${l}". It has ${scene.layers.join(", ")}.`);
  return mix(a.view ?? (a.at ? undefined : view), { ...state, ...a.state }, a.lights);
};
// The light of the last look stays here, so trying other lights on the same picture takes no new trace.
let looked: { key: string; n: Negative } | undefined;
async function lightFor(
  s: Scene,
  c: Camera,
  style: Style,
  w: number,
  hh: number,
  o: Options,
  e: { samples?: number; fine?: number; raw?: boolean }
) {
  const key = JSON.stringify([
    stamp,
    s.print.length,
    print(s.print),
    c,
    style,
    w,
    hh,
    e,
    o.old,
    o.proof,
    lensKey(o.optics),
    s.tris,
  ]);
  if (looked?.key === key) return looked.n;
  const n = (await gpu.expose(s, c, style, w, hh, o, e))!;
  looked?.n.destroy();
  looked = { key, n };
  return n;
}
const TOOLS: Record<string, (a: never) => Promise<unknown>> = {
  async status() {
    return {
      title: world.title,
      looking: {
        view: map ? "map" : (view ?? "free camera"),
        camera: cam,
        mode: compare ? "compare" : mode,
        state,
        selected: chosen || undefined,
        screen: { ms: round(speed, 1), samples: targets[mode]?.n, updates },
      },
      triangles: scene.tris,
      built_in_ms: Math.round(scene.took),
      shaders_ms: Math.round(gpu.compiled()),
      pictures_needed: route.pictures.length,
      problems: route.problems,
      error: trouble || undefined,
      rendering: job
        ? {
            view: job.view,
            style: job.style,
            percent: Math.round((job.n / job.samples) * 100),
            doing: job.doing || "tracing",
            left: jobs.length,
          }
        : undefined,
      making: making?.left,
      lights_not_kept: unsaved || undefined,
    };
  },
  async world() {
    return {
      chapters: world.chapters,
      state,
      views: Object.fromEntries(
        Object.entries(world.views).map(([id, v]) => [
          id,
          {
            ...v,
            links: v.links.map((l) => ("to" in l ? l : { ...l, does: undefined })),
            classic: progress(id, "classic") || "not rendered",
            cinematic: progress(id, "cinematic") || "not rendered",
          },
        ])
      ),
      objects: scene.things.map((t) => ({
        id: t.id,
        material: t.material,
        triangles: t.tris,
        low: t.low.map((n) => round(n)),
        high: t.high.map((n) => round(n)),
      })),
      lamps: scene.lamps,
      ...JSON.parse(JSON.stringify({ materials: world.materials, sky: scene.sky }, mapSignature)),
      optics: optics(view, state),
    };
  },
  async look(a: Look) {
    const st = { ...state, ...a.state },
      part = a.object ? await apart(a.object, st, a) : undefined,
      c = part?.camera ?? camFor(a),
      m = a.mode ?? "textured",
      w = Math.min(1920, a.width ?? 1120),
      hh = Math.round((w * 9) / 16),
      began = performance.now(),
      s = a.fine ? await closeUp(st, c, w, part) : (part?.scene ?? sceneIn(st)),
      o = options({
        optics: part ? undefined : optics(a.view ?? view, st),
        cut: a.cut,
        full: a.full,
        old: a.old ?? false,
        greys: a.greys ?? false,
        gain: part ? s.layers.map((): V3 => [1, 1, 1]) : mixFor(a),
        ...(part && { exposure: 1.5 }),
        chosen: a.highlight ? s.things.findIndex((t) => t.id === a.highlight) + 1 : 0,
        proof: a.proof,
      }),
      e = { samples: a.samples ?? (m === "cinematic" ? 64 : undefined), fine: a.fine ? FINE : 1, raw: a.raw };
    const blob = traced(m)
      ? await gpu.develop(await lightFor(s, c, m, w, hh, o, e), m, o)
      : (await gpu.picture(s, c, m, w, hh, o, e))!;
    return {
      image: await base64(blob),
      info: {
        camera: c,
        mode: m,
        optics: m === "cinematic" ? o.optics : undefined,
        ms: Math.round(performance.now() - began),
        carving: a.fine ? carving : undefined,
        ...(part
          ? {
              objects: part.things
                .slice(0, 40)
                .map((t) => ({
                  id: t.id,
                  size: sub(t.high, t.low).map((n) => round(n)),
                  triangles: t.tris,
                  made_in_ms: Math.round(took.get(t.id) ?? 0) || undefined,
                })),
            }
          : {
              objects_across_the_picture: [0.1, 0.3, 0.5, 0.7, 0.9].map((y) =>
                [0.1, 0.3, 0.5, 0.7, 0.9].map((x) => s.pick(c.at, rayAt(c, x, y))?.id ?? "sky").join(", ")
              ),
            }),
      },
    };
  },
  /** Every slider's light on its own, then all of them together, and can change the desk. */
  async lights(a: Look & { set?: Levels; only_this_view?: boolean }) {
    if (a.set) {
      mixFor({ lights: a.set });
      const v = a.only_this_view ? a.view : undefined;
      if (a.only_this_view && !v) throw new Error("Say which view.");
      world = { ...world, desk: setLevels(world.desk ?? blankDesk, a.set, v) };
      desk = unsaved ? setLevels(desk, a.set, v) : world.desk!;
      edits++;
      await saveDesk(world.desk!);
      draw();
    }
    const c = camFor(a),
      s = inState(a.state),
      w = 640,
      hh = 360,
      gain = mixFor(a),
      lens = optics(a.view ?? view, { ...state, ...a.state }),
      n = await lightFor(s, c, "cinematic", w, hh, options({ optics: lens }), { samples: a.samples ?? 48 }),
      cells = [
        ...s.layers.map((l, i) => ({
          name: l,
          gain: gain.map((g, j) => (j === i ? g : ([0, 0, 0] as V3))),
          greys: false,
        })),
        { name: "together", gain, greys: false },
        { name: "together, in five greys", gain, greys: true },
      ],
      cols = Math.ceil(Math.sqrt(cells.length)),
      sheet = new OffscreenCanvas(cols * w, Math.ceil(cells.length / cols) * (hh + 26)),
      x = sheet.getContext("2d")!;
    x.fillStyle = "#121315";
    x.fillRect(0, 0, sheet.width, sheet.height);
    x.fillStyle = "#fff";
    x.font = "15px system-ui";
    for (const [i, cell] of cells.entries()) {
      const px = (i % cols) * w,
        py = Math.floor(i / cols) * (hh + 26);
      x.drawImage(
        await createImageBitmap(
          await gpu.develop(n, "cinematic", options({ optics: lens, old: false, greys: cell.greys, gain: cell.gain }))
        ),
        px,
        py
      );
      x.fillText(cell.name, px + 6, py + hh + 18);
    }
    return {
      image: await base64(await sheet.convertToBlob()),
      info: {
        desk: world.desk,
        state_sets: world.lights?.({ ...state, ...a.state }),
        groups: Object.fromEntries(
          s.layers.map((l, i) => [
            l,
            {
              used: gain[i]!.map((v) => round(v, 3)),
              lamps: [...s.lamps, ...s.things.filter((t) => world.materials[t.material]?.glow)]
                .filter((t) => (t.light ?? t.id.split(".")[0]) === l)
                .map((t) => t.id)
                .slice(0, 12),
            },
          ])
        ),
      },
    };
  },
  /** What is at one spot of a picture, and which lamps light it. */
  async probe(a: Look & { x?: number; y?: number }) {
    const c = camFor(a),
      s = inState(a.state),
      x = a.x ?? 0.5,
      y = a.y ?? 0.5,
      d = unit(rayAt(c, x, y)),
      hit = s.pick(c.at, d),
      gain = mixFor(a),
      side = 24,
      three = (v: V3, n = 3) => v.map((k) => round(k, n)) as V3;
    // A tiny picture through a very long lens, so only this spot is traced. It covers about 8 pixels of a finished picture.
    const near: Camera = {
        at: c.at,
        yaw: (Math.atan2(-d[0], d[1]) * 180) / Math.PI,
        pitch: (Math.asin(d[2]) * 180) / Math.PI,
        lens: (c.lens * world.picture[0]) / 8,
      },
      all = await gpu.measure(s, near, side, side, options({ optics: undefined }), a.samples ?? 400);
    const mean = all.map(
        (l) =>
          [0, 1, 2].map((k) => {
            let t = 0;
            for (let i = k; i < l.length; i += 4) t += l[i]!;
            return t / side / side;
          }) as V3
      ),
      used = mean.map((m, i) => m.map((v, k) => v * gain[i]![k]! * world.exposure) as V3),
      grey = (v: V3) => dot(v, [0.2126, 0.7152, 0.0722]),
      sum = used.reduce<V3>((t, v) => add(t, v), [0, 0, 0]),
      total = grey(sum) || 1e-9;
    const off = hit && sub(d, scale(hit.normal, 2 * dot(d, hit.normal))),
      next = hit && off && s.pick(add(hit.at, scale(hit.normal, 0.002)), off),
      thing = hit && s.things.find((t) => t.id === hit.id),
      link = a.view && linkAt(s, a.view, x, y);
    return {
      object: hit?.id ?? "sky",
      ...(hit && {
        material: thing!.material,
        at: three(hit.at),
        distance: round(hit.distance),
        facing: three(hit.normal),
        inside_something: hit.inside || undefined,
      }),
      ...(link && { link: "to" in link ? `goes to ${link.to}` : link.says }),
      light: {
        colour: sum.map((v) => +v.toPrecision(3)),
        stops_from_middle_grey: round(Math.log2(total / 0.18), 1),
        from: Object.fromEntries(s.layers.map((l, i) => [l, `${round((grey(used[i]!) / total) * 100, 1)}%`])),
      },
      ...(hit && { a_mirror_here_would_show: next ? { object: next.id, distance: round(next.distance) } : "sky" }),
    };
  },
  async measure(a: Look) {
    const w = Math.min(1280, a.width ?? 320),
      hh = Math.round((w * 9) / 16),
      began = performance.now(),
      s = inState(a.state),
      all = await gpu.measure(
        s,
        camFor(a),
        w,
        hh,
        options({ optics: optics(a.view ?? view, { ...state, ...a.state }), proof: a.proof }),
        a.samples ?? 64
      ),
      gain = mixFor(a);
    const mean = (x0: number, y0: number, x1: number, y1: number, only?: number) => {
      const t = [0, 0, 0];
      let n = 0;
      for (let y = Math.floor(y0 * hh); y < y1 * hh; y++)
        for (let x = Math.floor(x0 * w); x < x1 * w; x++) {
          const i = (y * w + x) * 4;
          all.forEach((l, g) => {
            if (only === undefined || g === only) for (let k = 0; k < 3; k++) t[k]! += l[i + k]! * gain[g]![k]!;
          });
          n++;
        }
      return t.map((v) => +(v / n).toPrecision(4));
    };
    return {
      average: mean(0, 0, 1, 1),
      by_light: Object.fromEntries(s.layers.map((l, i) => [l, mean(0, 0, 1, 1, i)])),
      rows_of_6_by_4: [0, 1, 2, 3].map((j) =>
        [0, 1, 2, 3, 4, 5].map((i) => mean(i / 6, j / 4, (i + 1) / 6, (j + 1) / 4).join(" "))
      ),
      ms: Math.round(performance.now() - began),
    };
  },
  async sheet(a: { mode?: Mode; samples?: number }) {
    const ids = Object.keys(world.views),
      cols = Math.ceil(Math.sqrt(ids.length)),
      w = 560,
      hh = 315,
      c = new OffscreenCanvas(cols * w, Math.ceil(ids.length / cols) * (hh + 26)),
      x = c.getContext("2d")!,
      m = a.mode ?? "textured";
    x.fillStyle = "#121315";
    x.fillRect(0, 0, c.width, c.height);
    for (const [i, id] of ids.entries()) {
      const b = await gpu.picture(
          scene,
          camOf(world.views[id]!),
          m,
          w,
          hh,
          options({
            cut: undefined,
            chosen: 0,
            old: false,
            greys: false,
            optics: optics(id, state),
            gain: mix(id, state),
          }),
          { samples: a.samples ?? (m === "cinematic" ? 32 : 4) }
        ),
        px = (i % cols) * w,
        py = Math.floor(i / cols) * (hh + 26);
      x.drawImage(await createImageBitmap(b!), px, py);
      x.fillStyle = "#fff";
      x.font = "15px system-ui";
      x.fillText(id, px + 6, py + hh + 18);
    }
    return { image: await base64(await c.convertToBlob()), info: { views: ids } };
  },
  async render(a: { views?: string[]; style?: Style | "both"; samples?: number; again?: boolean; wait?: boolean }) {
    const styles: Style[] = !a.style || a.style === "both" ? ["classic", "cinematic"] : [a.style];
    for (const v of a.views ?? []) if (!world.views[v]) throw new Error(`There is no view called "${v}".`);
    const list = styles.flatMap((s) => plan(s, { views: a.views, samples: a.samples, again: a.again })),
      began = performance.now();
    if (!list.length) return { pictures: [], note: "Those are all up to date." };
    queue(list);
    if (a.wait) while (job || jobs.length) await sleep(300);
    return {
      pictures: list.flatMap((j) =>
        j.states.map((s) => `renders/${isLab ? "lab/" : ""}${fileName(j.view, s, j.style)}`)
      ),
      ...(a.wait
        ? { seconds: round((performance.now() - began) / 1000, 1), error: trouble || undefined }
        : { note: "Started. Ask for status to follow it." }),
    };
  },
  async remake() {
    forgetShapes();
    load(world);
    await ready();
    return { triangles: scene.tris, ms: Math.round(scene.took), error: trouble || undefined };
  },
  async show(a: Look & { map?: boolean; play?: boolean }) {
    if (a.mode) setMode(a.mode);
    if (a.map !== undefined && a.map !== !!map) toggleMap();
    if (a.state) {
      if (a.state.study !== undefined && (changingStudy || job || pinning))
        throw new Error("The material bench is busy.");
      await switches({ ...state, ...a.state });
      await ready();
      if (a.state.study && state.study !== a.state.study) throw new Error(trouble || "The material did not load.");
    }
    if (a.view) go(a.view);
    else if (a.at || a.yaw !== undefined || a.pitch !== undefined || a.lens) {
      free();
      cam = {
        ...cam,
        ...Object.fromEntries(
          (["at", "yaw", "pitch", "lens"] as const).filter((k) => a[k] !== undefined).map((k) => [k, a[k]])
        ),
      };
    }
    if (a.highlight !== undefined) chosen = a.highlight;
    if (a.play !== undefined && a.play !== play) togglePlay();
    draw();
    return { ok: true };
  },
};
if (import.meta.hot) {
  import.meta.hot.accept("../world/index.ts", (m) => {
    if (!isLab && m) load(m.default as World);
  });
  import.meta.hot.accept("../world/lab/index.ts", async (m) => {
    if (!labMaps || !m) return;
    const next = labMaps.withTextures(m.default as World);
    await labMaps.prepareStudy(next, state.study);
    load(next);
  });
  import.meta.hot.on("studio:call", async (c: { id: string; page: string; tool: string; args: never }) => {
    if (c.page !== page) return;
    let result: unknown;
    try {
      const t = TOOLS[c.tool];
      if (!t) throw new Error(`There is no tool called "${c.tool}".`);
      await gpu.ready();
      await ready();
      const study = (c.args as Look | undefined)?.state?.study;
      if (labMaps && study && study !== state.study && c.tool !== "show") {
        await labMaps.prepareStudy(world, study, state.study);
      }
      result = await t(c.args ?? ({} as never));
    } catch (e) {
      result = { error: e instanceof Error ? e.message : String(e) };
    }
    import.meta.hot!.send("studio:reply", { id: c.id, result });
  });
  const hello = () => import.meta.hot!.send("studio:hello", { page, level: isLab ? "lab" : "adventure" });
  hello();
  setInterval(hello, 2000);
  addEventListener("pagehide", () => import.meta.hot!.send("studio:bye", { page }));
}

if (labMaps && state.study) {
  try {
    await labMaps.prepareStudy(world, state.study);
  } catch (error) {
    delete state.study;
    fail(error);
  }
}
load(world);
if (!scene!) draw();
dressed = labMaps
  ?.loadPieces()
  .then(async () => {
    while (making) await making.done;
    load(labMaps.dress(world));
  })
  .catch(fail);
let before = performance.now();
(async function loop() {
  for (;;) {
    await new Promise(requestAnimationFrame);
    const now = performance.now();
    fly(Math.min(0.1, (now - before) / 1000));
    before = now;
    try {
      await paint();
    } catch (e) {
      fail(e);
      await sleep(1000);
    }
  }
})();
