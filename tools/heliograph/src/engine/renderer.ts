// Draws the world with WebGPU: the live modes, the two renderers, and pictures of any size in the background.
// A traced picture is first a negative: raw light, one layer per group of lamps. Developing it mixes the layers and applies the film.
import CLASSIC from "./classic.wgsl?raw";
import LIGHT from "./light.wgsl?raw";
import LIVE from "./live.wgsl?raw";
import NEGATIVE from "./negative.wgsl?raw";
import RASTER from "./raster.wgsl?raw";
import SCENE from "./scene.wgsl?raw";
import SHOOT from "./shoot.wgsl?raw";
import SHOW from "./show.wgsl?raw";
import TRACE from "./trace.wgsl?raw";
import { pickPalette } from "./palette.ts";
import type { Scene } from "./scene.ts";
import type { Optics } from "./world.ts";
import type { V3 } from "./shape.ts";

export const MODES = ["wireframe", "grey", "fullbright", "textured", "classic", "cinematic"] as const;
export type Mode = (typeof MODES)[number];
export type Style = "classic" | "cinematic";
/** Modes that find surfaces with a ray and shade them without shadows. */
export const quick = (m: Mode) => m === "fullbright" || m === "textured";
/** Samples that smooth the edges of a quick mode. */
export const SMOOTH = 8;
export const traced = (m: Mode): m is Style => m === "classic" || m === "cinematic";
export interface Camera {
  at: V3;
  yaw: number;
  pitch: number;
  lens: number;
}
export interface Options {
  optics?: Optics;
  exposure: number;
  cut?: number;
  full?: boolean;
  chosen?: number;
  split?: number;
  old?: boolean;
  greys?: boolean;
  /** The light desk: how much of each layer to use, as red, green and blue. */
  gain?: V3[];
  /** 1 finds lamps only by aiming, 2 only by bouncing. Both must come out equally bright, or the light is wrong. */
  proof?: number;
}
/** Raw light from one camera. `fine` is how many times wider than the picture it was traced. */
export interface Negative {
  w: number;
  h: number;
  fine: number;
  layers: string[];
  count: number;
  shown: [number, number];
  buffer: GPUBuffer;
  destroy(): void;
}
export function axes(c: Camera) {
  const y = (c.yaw * Math.PI) / 180,
    p = (c.pitch * Math.PI) / 180,
    right: V3 = [Math.cos(y), Math.sin(y), 0],
    fwd: V3 = [-Math.sin(y) * Math.cos(p), Math.cos(y) * Math.cos(p), Math.sin(p)],
    up: V3 = [right[1] * fwd[2], -right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
  return { right, up, fwd };
}
export const MAX = { classic: 16, cinematic: 256 };
/** Finished cinematic pictures are traced at twice the width and height, so bright edges stay smooth. */
export const FINE = 2;
/** The shaders can hold this many layers. */
export const LAYERS = 8;

let swap: ((next: Record<string, string | undefined>) => void) | undefined;
if (import.meta.hot)
  import.meta.hot.accept(
    [
      "./classic.wgsl?raw",
      "./light.wgsl?raw",
      "./live.wgsl?raw",
      "./negative.wgsl?raw",
      "./raster.wgsl?raw",
      "./scene.wgsl?raw",
      "./shoot.wgsl?raw",
      "./show.wgsl?raw",
      "./trace.wgsl?raw",
    ],
    ([CLASSIC, LIGHT, LIVE, NEGATIVE, RASTER, SCENE, SHOOT, SHOW, TRACE]) =>
      swap?.(
        Object.fromEntries(
          Object.entries({ CLASSIC, LIGHT, LIVE, NEGATIVE, RASTER, SCENE, SHOOT, SHOW, TRACE }).map(([k, m]) => [
            k,
            m?.default as string | undefined,
          ])
        )
      )
  );

export type Renderer = Awaited<ReturnType<typeof openRenderer>>;
export async function openRenderer(canvas: HTMLCanvasElement, say: (error: string) => void, changed: () => void) {
  const adapter = await navigator.gpu?.requestAdapter();
  if (!adapter) throw new Error("This browser has no WebGPU. Open the page in Chrome or Edge.");
  const device = await adapter.requestDevice({
      requiredLimits: {
        maxStorageBufferBindingSize: adapter.limits.maxStorageBufferBindingSize,
        maxBufferSize: adapter.limits.maxBufferSize,
      },
    }),
    { queue } = device;
  device.addEventListener("uncapturederror", (e) => say(e.error.message));
  void device.lost.then((i) => say(`The graphics card stopped: ${i.message}`));
  const context = canvas.getContext("webgpu")!,
    format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format });

  // ---------- shaders ----------
  const PIC: GPUTextureFormat = "rgba8unorm",
    ALL = 7,
    storage = (binding: number, visibility: number, type: GPUBufferBindingType = "read-only-storage") => ({
      binding,
      visibility,
      buffer: { type },
    });
  const worldLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: ALL, buffer: {} },
        ...[1, 2, 3, 4, 5, 6, 7].map((i) => storage(i, ALL)),
        { binding: 8, visibility: ALL, texture: { sampleType: "unfilterable-float" } },
      ],
    }),
    lightLayout = device.createBindGroupLayout({ entries: [storage(0, 4, "storage")] });
  const showLayout = device.createBindGroupLayout({
      entries: [{ binding: 0, visibility: 6, buffer: {} }, storage(1, 6), storage(2, 6), storage(3, 6), storage(4, 6)],
    }),
    cleanLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: 4, buffer: {} },
        storage(1, 4),
        storage(2, 4),
        storage(3, 4, "storage"),
        storage(4, 4, "storage"),
      ],
    });
  let text = { CLASSIC, LIGHT, LIVE, NEGATIVE, RASTER, SCENE, SHOOT, SHOW, TRACE };
  const hashed = (...files: (keyof typeof text)[]) => {
    let h = 7;
    for (const f of files)
      for (let i = 0; i < text[f].length; i++) h = Math.imul(h ^ text[f].charCodeAt(i), 0x45d9f3b) ^ (h >>> 15);
    return (h >>> 0).toString(36);
  };

  async function compile() {
    const began = performance.now(),
      shader = async (...files: (keyof typeof text)[]) => {
        device.pushErrorScope("validation");
        const m = device.createShaderModule({ code: files.map((f) => text[f]).join("\n") });
        void device.popErrorScope();
        const bad = (await m.getCompilationInfo()).messages.find((x) => x.type === "error");
        if (!bad) return m;
        let line = bad.lineNum,
          at = 0;
        while (at < files.length - 1 && line > text[files[at]!].split("\n").length)
          line -= text[files[at++]!].split("\n").length;
        throw new Error(
          `${files[at]!.toLowerCase()}.wgsl, line ${line}: ${bad.message}\n${text[files[at]!].split("\n")[line - 1]?.slice(Math.max(0, bad.linePos - 60), bad.linePos + 60) ?? ""}`
        );
      };
    const [raster, trace, show, negative] = await Promise.all([
      shader("SCENE", "RASTER"),
      shader("SCENE", "SHOOT", "TRACE", "CLASSIC", "LIGHT", "LIVE"),
      shader("SHOW"),
      shader("NEGATIVE"),
    ]);
    const layout = (...bindGroupLayouts: GPUBindGroupLayout[]) => device.createPipelineLayout({ bindGroupLayouts }),
      depth = (on: boolean) => ({
        depthStencil: {
          format: "depth32float" as const,
          depthWriteEnabled: on,
          depthCompare: on ? ("greater" as const) : ("always" as const),
        },
        multisample: { count: 4 },
      });
    const drawing = async (f: GPUTextureFormat) => {
      const make = (module: GPUShaderModule, vs: string, fs: string, l: GPUPipelineLayout, rest = {}) =>
        device.createRenderPipelineAsync({
          layout: l,
          vertex: { module, entryPoint: vs },
          fragment: { module, entryPoint: fs, targets: [{ format: f }] },
          ...rest,
        });
      const [things, back, film] = await Promise.all([
        make(raster, "vs", "fs", layout(worldLayout), depth(true)),
        make(raster, "backVs", "backFs", layout(worldLayout), depth(false)),
        make(show, "vs", "fs", layout(showLayout)),
      ]);
      return { things, back, film };
    };
    const computing = async <K extends string>(module: GPUShaderModule, l: GPUPipelineLayout, ...names: K[]) =>
      Object.fromEntries(
        await Promise.all(
          names.map(async (entryPoint) => [
            entryPoint,
            await device.createComputePipelineAsync({ layout: l, compute: { module, entryPoint } }),
          ])
        )
      ) as Record<K, GPUComputePipeline>;
    const [screen, picture, tracing, cleaning, optics] = await Promise.all([
      drawing(format),
      drawing(PIC),
      computing(trace, layout(worldLayout, lightLayout), "classic", "cinematic", "seen", "live"),
      computing(negative, layout(cleanLayout), "begin", "sweep", "restore", "pack", "unpack"),
      computing(show, layout(showLayout, lightLayout), "highlights", "horizontal", "vertical"),
    ]);
    return {
      draw: { [format]: screen, [PIC]: picture } as Record<string, typeof screen>,
      ...tracing,
      ...cleaning,
      ...optics,
      took: performance.now() - began,
    };
  }
  let pipes = await compile(),
    live: Scene | undefined,
    calm = true;
  type Pipes = typeof pipes;
  // An edit can touch several shader files, and they arrive one by one. The newest text always stays, and the last shaders that worked keep drawing until the set compiles.
  let latest = 0,
    making = Promise.resolve();
  swap = (next) => {
    making = remake(next);
  };
  async function remake(next: Record<string, string | undefined>) {
    text = { ...text, ...Object.fromEntries(Object.entries(next).filter(([, v]) => v)) };
    const mine = ++latest;
    try {
      const p = await compile();
      if (mine === latest) {
        pipes = p;
        changed();
      }
    } catch (e) {
      if (mine === latest) say(e instanceof Error ? e.message : String(e));
    }
  }

  // ---------- the world on the card ----------
  const put = (data: BufferSource & { byteLength: number }, usage: number) => {
    const b = device.createBuffer({ size: Math.max(16, Math.ceil(data.byteLength / 4) * 4), usage: usage | 8 });
    queue.writeBuffer(b, 0, data as ArrayBuffer);
    return b;
  };
  // A picture holds on to the world it started with, so an edit in the middle of it can't leave half of each.
  const kept = new Map<Scene, { buffers: GPUBuffer[]; sheet: Sheet; users: number }>();
  // Material images are the heaviest part of a world and rarely change, so worlds with the same ones share a texture.
  interface Sheet {
    texture: GPUTexture;
    spots: Scene["maps"]["spots"];
    users: number;
  }
  const sheets = new Set<Sheet>();
  function hold(s: Scene) {
    const k = kept.get(s);
    if (k) {
      k.users++;
      return;
    }
    const { width, height, spots } = s.maps;
    let sheet = [...sheets].find((x) => s.maps.matches(x.spots));
    if (!sheet) {
      if (Math.max(width, height) > device.limits.maxTextureDimension2D)
        throw new Error("The combined sky and material maps exceed the card's texture size.");
      const texture = device.createTexture({
        size: [width, height],
        format: "rgba16float",
        usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING,
      });
      for (const [map, origin] of spots)
        queue.writeTexture(
          { texture, origin },
          (map.pixels instanceof Float16Array ? map.pixels : new Float16Array(map.pixels)) as Float16Array<ArrayBuffer>,
          { bytesPerRow: map.width * 8 },
          [map.width, map.height]
        );
      sheets.add((sheet = { texture, spots: new Map(spots), users: 0 }));
    }
    sheet.users++;
    const buffers = [
      s.data.things,
      s.data.nodes,
      s.data.verts,
      s.data.tris,
      s.data.materials,
      s.data.lamps,
      s.data.emitters,
    ].map((d) => put(d as never, 128));
    kept.set(s, { users: 1, buffers, sheet });
  }
  function drop(s: Scene) {
    const k = kept.get(s);
    if (!k || --k.users) return;
    kept.delete(s);
    void queue.onSubmittedWorkDone().then(() => {
      k.buffers.forEach((b) => b.destroy());
      if (!--k.sheet.users) {
        sheets.delete(k.sheet);
        k.sheet.texture.destroy();
      }
    });
  }

  // Work for the card is cut into short pieces that take turns. The screen goes first while the camera moves. Everything else waits in one line.
  const line: [(() => void)[], (() => void)[]] = [[], []];
  let busy = false;
  type Rank = 0 | 1;
  async function inTurn<T>(rank: Rank, run: () => Promise<T>) {
    if (busy) await new Promise<void>((go) => line[rank].push(go));
    busy = true;
    try {
      return await run();
    } finally {
      const next = line[0].shift() ?? line[1].shift();
      if (next) next();
      else busy = false;
    }
  }

  /** Everything one picture needs to keep between samples. */
  function target(w: number, h: number, layers = 1, guides = 0) {
    const frame = device.createBuffer({ size: 432, usage: 72 }),
      showing = device.createBuffer({ size: 208, usage: 72 }),
      palette = device.createBuffer({ size: 4096, usage: 136 });
    let glow: [GPUBuffer, GPUBuffer] | undefined,
      light: GPUBuffer | undefined,
      clean: GPUBuffer | undefined,
      scratch: [GPUBuffer, GPUBuffer] | undefined,
      depth: GPUTexture | undefined,
      colors: GPUTexture | undefined;
    return {
      w,
      h,
      layers,
      n: 0,
      rows: 64,
      frame,
      showing,
      palette,
      halos(width: number, height: number) {
        const size = Math.ceil(width / 2) * Math.ceil(height / 2) * 16;
        if (!glow || glow[0].size < size) {
          glow?.forEach((b) => b.destroy());
          glow = [device.createBuffer({ size, usage: 128 }), device.createBuffer({ size, usage: 128 })];
        }
        return glow;
      },
      /** Samples in the cleaned copy, or 0 when there is none. */ cleaned: 0,
      light: () => (light ??= device.createBuffer({ size: w * h * 16 * (layers + guides), usage: 132 })),
      clean: () => (clean ??= device.createBuffer({ size: w * h * 16 * layers, usage: 132 })),
      scratch: () =>
        (scratch ??= [0, 1].map(() => device.createBuffer({ size: w * h * 16, usage: 128 })) as [GPUBuffer, GPUBuffer]),
      restart() {
        this.n = this.cleaned = 0;
      },
      screens: (f: GPUTextureFormat) => {
        if (colors?.format !== f) {
          colors?.destroy();
          colors = undefined;
        }
        return [
          (colors ??= device.createTexture({ size: [w, h], format: f, usage: 16, sampleCount: 4 })),
          (depth ??= device.createTexture({ size: [w, h], format: "depth32float", usage: 16, sampleCount: 4 })),
        ] as const;
      },
      destroy() {
        for (const b of [frame, showing, palette, light, clean, ...(scratch ?? []), ...(glow ?? []), depth, colors])
          b?.destroy();
      },
    };
  }
  type Target = ReturnType<typeof target>;
  const blank = device.createBuffer({ size: 64, usage: 128 }),
    blanks = [0, 1].map(() => device.createBuffer({ size: 64, usage: 128 }));
  const group = (layout: GPUBindGroupLayout, buffers: GPUBuffer[]) =>
    device.createBindGroup({ layout, entries: buffers.map((buffer, binding) => ({ binding, resource: { buffer } })) });
  function worldGroup(t: Target, s: Scene) {
    const k = kept.get(s)!;
    return device.createBindGroup({
      layout: worldLayout,
      entries: [
        ...[t.frame, ...k.buffers].map((buffer, binding) => ({ binding, resource: { buffer } })),
        { binding: 8, resource: k.sheet.texture.createView() },
      ],
    });
  }
  const gains = (o: Options) => Array.from({ length: LAYERS }, (_, i) => [...(o.gain?.[i] ?? [1, 1, 1]), 0]).flat();
  function frame(t: Target, scene: Scene, c: Camera, mode: Mode, o: Options, row = 0) {
    const b = new ArrayBuffer(432),
      f = new Float32Array(b),
      u = new Uint32Array(b),
      { right, up, fwd } = axes(c),
      half = 18 / c.lens,
      s = scene.sky,
      key = s.key.from,
      kl = Math.hypot(...key) || 1;
    f.set([...c.at, 0, ...right, half, ...up, (half * t.h) / t.w, ...fwd, 0]);
    u.set([t.w, t.h, row, t.n], 16);
    f.set(
      [
        ...s.horizon,
        s.clouds,
        ...s.zenith,
        s.fog,
        key[0] / kl,
        key[1] / kl,
        key[2] / kl,
        s.fogTop ?? 60,
        ...s.key.color,
        0,
        ...s.ambient,
        0,
      ],
      20
    );
    u.set([scene.root, scene.lights, MODES.indexOf(mode), o.chosen ?? 0], 40);
    f.set([o.cut ?? 1e9, o.exposure, o.full ? 1 : 0, o.proof ?? 0], 44);
    u[48] = t.layers;
    f.set(gains(o), 56);
    const lens = o.optics,
      env = s.hdri,
      mist = s.mist;
    if (lens?.focus && lens.fStop && lens.fStop > 0)
      f.set([lens.focus, c.lens / (2000 * lens.fStop), lens.blades ?? 0], 88);
    if (env) f.set([...scene.maps.register(env.image), (env.yaw ?? 0) / 360], 92);
    if (mist) f.set([...mist.at, mist.density, ...mist.radii], 96);
    f[104] = s.occlusion ?? 0;
    queue.writeBuffer(t.frame, 0, b);
  }

  // ---------- drawing ----------
  function raster(
    t: Target,
    scene: Scene,
    view: GPUTextureView,
    f: GPUTextureFormat,
    c: Camera,
    mode: Mode,
    o: Options
  ) {
    frame(t, scene, c, mode, o);
    const [colors, depth] = t.screens(f),
      e = device.createCommandEncoder(),
      p = e.beginRenderPass({
        colorAttachments: [{ view: colors.createView(), resolveTarget: view, loadOp: "clear", storeOp: "discard" }],
        depthStencilAttachment: {
          view: depth.createView(),
          depthClearValue: 0,
          depthLoadOp: "clear",
          depthStoreOp: "discard",
        },
      }),
      { things, back } = pipes.draw[f]!;
    p.setBindGroup(0, worldGroup(t, scene));
    p.setPipeline(back);
    p.draw(3);
    p.setPipeline(things);
    scene.draws.forEach((d, i) => {
      const [first, count] = o.full ? d.full : d.block;
      p.draw(count, 1, first, i);
    });
    p.end();
    queue.submit([e.finish()]);
  }
  function compute(pipe: GPUComputePipeline, groups: GPUBindGroup[], w: number, h: number) {
    const e = device.createCommandEncoder(),
      p = e.beginComputePass();
    p.setPipeline(pipe);
    groups.forEach((g, i) => p.setBindGroup(i, g));
    p.dispatchWorkgroups(Math.ceil(w / 8), Math.ceil(h / 8));
    p.end();
    queue.submit([e.finish()]);
  }
  interface Turn {
    rank?: Rank;
    stop?: () => boolean;
    with?: Pipes;
  }
  /** Adds one sample to every pixel, in strips short enough to keep the desktop smooth. Returns false when `stop` says so. */
  async function sample(
    t: Target,
    scene: Scene,
    c: Camera,
    mode: Mode | "seen",
    o: Options,
    { rank = 1, stop = () => false, with: p0 = pipes }: Turn = {}
  ) {
    hold(scene);
    try {
      const pipe = p0[mode === "seen" || traced(mode) ? mode : "live"],
        groups = [worldGroup(t, scene), group(lightLayout, [t.light()])];
      for (let row = 0; row < t.h;) {
        const rows = Math.min(t.rows, t.h - row);
        const took = await inTurn(rank, async () => {
          if (stop()) return;
          const began = performance.now();
          frame(t, scene, c, mode === "seen" ? "cinematic" : mode, o, row);
          compute(pipe, groups, t.w, rows);
          await queue.onSubmittedWorkDone();
          return performance.now() - began;
        });
        if (took === undefined) return false;
        row += rows;
        t.rows = Math.max(
          8,
          Math.min(Math.ceil(t.h / 8) * 8, Math.round((rows * Math.min(3, (calm ? 28 : 12) / took)) / 8) * 8)
        );
      }
      t.n++;
      return true;
    } finally {
      drop(scene);
    }
  }

  // ---------- negatives ----------
  interface Step {
    pipe: GPUComputePipeline;
    layer: number;
    step?: number;
    /** Where in the last buffer but one the result goes. */ out?: number;
    use: [light: GPUBuffer, a: GPUBuffer, b: GPUBuffer, halves: GPUBuffer];
  }
  const LOAD = 1.5e6; // pixels of work that take the card a few milliseconds
  /** Runs steps of negative.wgsl over a picture, in batches small enough to take turns. */
  async function develops(
    steps: Step[],
    t: { w: number; h: number; layers: number; n: number },
    rank: Rank,
    stop?: () => boolean
  ) {
    const band = Math.min(Math.ceil(t.h / 8) * 8, Math.max(8, Math.floor(LOAD / t.w / 8) * 8)),
      pieces = steps.flatMap((s) => Array.from({ length: Math.ceil(t.h / band) }, (_, i) => ({ ...s, row: i * band }))),
      many = Math.max(1, Math.floor(LOAD / band / t.w));
    for (let i = 0; i < pieces.length; i += many) {
      const on = await inTurn(rank, async () => {
        if (stop?.()) return false;
        const e = device.createCommandEncoder(),
          p = e.beginComputePass(),
          sizes: GPUBuffer[] = [];
        for (const s of pieces.slice(i, i + many)) {
          const u = device.createBuffer({ size: 48, usage: 72 });
          sizes.push(u);
          queue.writeBuffer(
            u,
            0,
            new Uint32Array([
              t.w,
              t.h,
              s.row,
              band,
              s.layer,
              t.layers,
              new Uint32Array(new Float32Array([t.n]).buffer)[0]!,
              s.step ?? 1,
              s.out ?? 0,
            ])
          );
          p.setPipeline(s.pipe);
          p.setBindGroup(0, group(cleanLayout, [u, ...s.use]));
          p.dispatchWorkgroups(Math.ceil(t.w / 8), Math.ceil(Math.min(band, t.h - s.row) / 8));
        }
        p.end();
        queue.submit([e.finish()]);
        await queue.onSubmittedWorkDone();
        sizes.forEach((u) => u.destroy());
        return true;
      });
      if (!on) return false;
    }
    return true;
  }
  /** Averages the samples so far and takes the grain out, layer by layer. The samples themselves stay as they are. */
  async function clean(t: Target, { rank = 1, stop, with: p0 = pipes }: Turn = {}) {
    const n = t.n,
      [x, y] = t.scratch(),
      light = t.light(),
      none = blanks[1]!;
    const steps = Array.from({ length: t.layers }, (_, layer): Step[] => [
      { pipe: p0.begin, layer, use: [light, blank, x, none] },
      ...(
        [
          [1, x, y],
          [2, y, x],
          [4, x, y],
          [8, y, x],
          [16, x, y],
        ] as const
      ).map(([step, a, b]): Step => ({ pipe: p0.sweep, layer, step, use: [light, a, b, none] })),
      { pipe: p0.restore, layer, out: layer * t.w * t.h, use: [light, y, t.clean(), none] },
    ]).flat();
    if (!(await develops(steps, t, rank, stop))) return false;
    t.cleaned = n;
    return true;
  }
  const negativeOf = (t: Target, layers: string[], fine = 1): Negative => ({
    w: t.w,
    h: t.h,
    fine,
    layers,
    count: t.cleaned ? 1 : t.n,
    shown: [t.w / fine, t.h / fine],
    buffer: t.cleaned ? t.clean() : t.light(),
    destroy: () => t.destroy(),
  });

  async function read(source: GPUBuffer, bytes: number, from = 0) {
    const b = device.createBuffer({ size: bytes, usage: 9 }),
      e = device.createCommandEncoder();
    e.copyBufferToBuffer(source, from, b, 0, bytes);
    queue.submit([e.finish()]);
    await b.mapAsync(1);
    const copy = b.getMappedRange().slice(0);
    b.destroy();
    return copy;
  }
  function show(
    t: Pick<Target, "showing" | "palette" | "halos">,
    a: Negative | undefined,
    b: Negative | undefined,
    view: GPUTextureView,
    f: GPUTextureFormat,
    size: [number, number],
    o: Options
  ) {
    const n = (a ?? b)!,
      bloom = b ? (o.optics?.bloom ?? 0) : 0,
      glare = b ? (o.optics?.glare ?? 0) : 0;
    queue.writeBuffer(
      t.showing,
      0,
      new Float32Array([
        ...size,
        a?.w ?? 1,
        a?.h ?? 1,
        b?.w ?? 1,
        b?.h ?? 1,
        a && b ? (o.split ?? 0.5) : a ? 2 : -1,
        o.exposure,
        o.old ? 1 : 0,
        b?.fine ?? 1,
        a?.count ?? 1,
        b?.count ?? 1,
        n.layers.length,
        o.greys ? 1 : 0,
        bloom,
        o.optics?.aces ? 1 : 0,
        ...gains(o),
        glare,
        0,
        0,
        0,
      ])
    );
    const inputs = (halo: GPUBuffer) =>
      group(showLayout, [t.showing, a?.buffer ?? blank, b?.buffer ?? blank, t.palette, halo]);
    let halo = blank;
    if (b && (bloom > 0 || glare > 0)) {
      const [x, y] = t.halos(b.w, b.h);
      const pass = (pipe: GPUComputePipeline, from: GPUBuffer, into: GPUBuffer) =>
        compute(pipe, [inputs(from), group(lightLayout, [into])], Math.ceil(b.w / 2), Math.ceil(b.h / 2));
      pass(pipes.highlights, blank, x);
      pass(pipes.horizontal, x, y);
      pass(pipes.vertical, y, x);
      halo = x;
    }
    const e = device.createCommandEncoder(),
      p = e.beginRenderPass({ colorAttachments: [{ view, loadOp: "clear", storeOp: "store" }] });
    p.setPipeline(pipes.draw[f]!.film);
    p.setBindGroup(0, inputs(halo));
    p.draw(3);
    p.end();
    queue.submit([e.finish()]);
  }
  /** Mixes the layers on the processor, for the few things that need the numbers. */
  async function mixed(n: Negative, o: Options) {
    const px = n.w * n.h,
      out = new Float32Array(px * 3),
      k = gains(o);
    for (let g = 0; g < n.layers.length; g++) {
      const l = new Float32Array(await read(n.buffer, px * 16, g * px * 16));
      for (let i = 0; i < px; i++)
        for (let c = 0; c < 3; c++) out[i * 3 + c]! += (l[i * 4 + c]! * k[g * 4 + c]!) / n.count;
    }
    return out;
  }
  async function pickColors(t: Target, n: Negative, o: Options) {
    const light = await mixed(n, o);
    queue.writeBuffer(
      t.palette,
      0,
      pickPalette(
        (function* () {
          for (let i = 0; i < light.length; i += 3) {
            const r = light[i]! * o.exposure,
              g = light[i + 1]! * o.exposure,
              b = light[i + 2]! * o.exposure,
              top = Math.max(1, r, g, b);
            yield [(r / top) ** (1 / 2.2), (g / top) ** (1 / 2.2), (b / top) ** (1 / 2.2)] as [number, number, number];
          }
        })()
      )
    );
  }
  async function toBlob(texture: GPUTexture) {
    const { width: w, height: h } = texture,
      row = Math.ceil((w * 4) / 256) * 256,
      b = device.createBuffer({ size: row * h, usage: 9 }),
      e = device.createCommandEncoder();
    e.copyTextureToBuffer({ texture }, { buffer: b, bytesPerRow: row }, [w, h]);
    queue.submit([e.finish()]);
    await b.mapAsync(1);
    const from = new Uint8Array(b.getMappedRange()),
      to = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) to.set(from.subarray(y * row, y * row + w * 4), y * w * 4);
    for (let i = 3; i < to.length; i += 4) to[i] = 255;
    b.destroy();
    const c = new OffscreenCanvas(w, h);
    c.getContext("2d")!.putImageData(new ImageData(to, w, h), 0, 0);
    return c.convertToBlob({ type: "image/png" });
  }
  interface Expose {
    samples?: number;
    fine?: number;
    raw?: boolean;
    each?: (n: number) => boolean | void;
  }
  /** Traces a picture into a negative, without touching the screen. Returns nothing when `each` says to stop. */
  async function expose(
    s: Scene,
    c: Camera,
    style: Style,
    w: number,
    h: number,
    o: Options,
    { samples = MAX[style], fine = 1, raw = false, each }: Expose = {}
  ) {
    const k = style === "cinematic" ? fine : 1,
      old = o.old && style === "classic",
      p0 = pipes,
      t = target(
        old ? Math.round((392 * w) / h) : w * k,
        old ? 392 : h * k,
        s.layers.length,
        style === "cinematic" ? 2 : 0
      );
    hold(s);
    try {
      for (let i = 0; i < samples; i++) {
        await sample(t, s, c, style, o, { with: p0 });
        if (each?.(i + 1) === false) {
          t.destroy();
          return;
        }
      }
      if (style === "cinematic" && !raw) await clean(t, { with: p0 });
      return { ...negativeOf(t, s.layers, k), shown: [w, h] } as Negative;
    } catch (e) {
      t.destroy();
      throw e;
    } finally {
      drop(s);
    }
  }
  /** Mixes a negative with the light desk, applies the film and returns a PNG. */
  async function develop(n: Negative, style: Style, o: Options) {
    const t = target(n.w, n.h),
      out = device.createTexture({ size: n.shown, format: PIC, usage: 17 });
    try {
      if (o.old && style === "classic") await pickColors(t, n, o);
      show(
        t,
        style === "classic" ? n : undefined,
        style === "classic" ? undefined : n,
        out.createView(),
        PIC,
        n.shown,
        o
      );
      return await toBlob(out);
    } finally {
      out.destroy();
      t.destroy();
    }
  }

  return {
    context,
    format,
    target,
    sample,
    clean,
    negativeOf,
    expose,
    develop,
    pickColors,
    hold,
    drop,
    compiled: () => pipes.took,
    /** Waits for edited shaders, so a picture never shows the old ones. */ async ready() {
      for (let m; m !== making;) await (m = making);
    },
    settled: () => queue.onSubmittedWorkDone(),
    /** Changes when a shader that affects the light does, so older negatives count as out of date. */
    print: (style: Style) =>
      style === "classic"
        ? hashed("SCENE", "SHOOT", "TRACE", "CLASSIC")
        : hashed("SCENE", "SHOOT", "TRACE", "LIGHT", "NEGATIVE"),
    /** Changes when the film does. Negatives stay good, and only need developing again. */
    film: () => hashed("SHOW"),
    /** While the camera moves, other work is cut into shorter pieces so the screen never waits long. */
    calm(on: boolean) {
      calm = on;
    },
    load(next: Scene) {
      hold(next);
      if (live) drop(live);
      live = next;
    },
    draw(t: Target, view: GPUTextureView, c: Camera, mode: Mode, o: Options) {
      if (live) raster(t, live, view, format, c, mode, o);
    },
    show: (
      t: Target,
      a: Negative | undefined,
      b: Negative | undefined,
      view: GPUTextureView,
      size: [number, number],
      o: Options
    ) => show(t, a, b, view, format, size, o),
    /** A finished picture as a PNG, in any mode. */
    async picture(s: Scene, c: Camera, mode: Mode, w: number, h: number, o: Options, e: Expose = {}) {
      if (traced(mode)) {
        const n = await expose(s, c, mode, w, h, o, e);
        if (!n) return;
        try {
          return await develop(n, mode, o);
        } finally {
          n.destroy();
        }
      }
      if (quick(mode)) {
        const t = target(w, h);
        try {
          for (let i = 0; i < SMOOTH; i++) await sample(t, s, c, mode, o);
          return await develop({ ...negativeOf(t, ["all"]), shown: [w, h] }, "classic", {
            exposure: mode === "fullbright" ? 1 : o.exposure,
            greys: o.greys,
          });
        } finally {
          t.destroy();
        }
      }
      const t = target(w, h),
        out = device.createTexture({ size: [w, h], format: PIC, usage: 17 });
      hold(s);
      try {
        raster(t, s, out.createView(), PIC, c, mode, o);
        await queue.onSubmittedWorkDone();
        return await toBlob(out);
      } finally {
        out.destroy();
        t.destroy();
        drop(s);
      }
    },
    /** A negative as half floats, for saving: every layer's red, then its green, then its blue. */
    async pack(n: Negative) {
      const bytes = n.w * n.h * 6,
        out = new Uint8Array(bytes * n.layers.length),
        halves = device.createBuffer({ size: bytes, usage: 132 }),
        job = { ...n, layers: n.layers.length, n: 1 };
      try {
        for (let g = 0; g < n.layers.length; g++) {
          await develops([{ pipe: pipes.pack, layer: g, use: [blank, n.buffer, blanks[0]!, halves] }], job, 1);
          out.set(new Uint8Array(await read(halves, bytes)), g * bytes);
        }
      } finally {
        halves.destroy();
      }
      return out;
    },
    async unpack(
      w: number,
      h: number,
      fine: number,
      layers: string[],
      data: Uint8Array<ArrayBuffer>
    ): Promise<Negative> {
      const bytes = w * h * 6,
        halves = device.createBuffer({ size: bytes, usage: 136 }),
        buffer = device.createBuffer({ size: w * h * 16 * layers.length, usage: 132 }),
        job = { w, h, layers: layers.length, n: 1 };
      for (let g = 0; g < layers.length; g++) {
        queue.writeBuffer(halves, 0, data, g * bytes, bytes);
        await develops([{ pipe: pipes.unpack, layer: g, use: [blank, blank, buffer, halves] }], job, 1);
      }
      halves.destroy();
      return { w, h, fine, layers, count: 1, shown: [w / fine, h / fine], buffer, destroy: () => buffer.destroy() };
    },
    /** For every pixel, which object it shows (1 + its place in the list, or 0 for none) and how far away it is. */
    async seen(s: Scene, c: Camera, w: number, h: number) {
      const t = target(w, h);
      try {
        await sample(t, s, c, "seen", { exposure: 1 });
        return new Float32Array(await read(t.light(), w * h * 16));
      } finally {
        t.destroy();
      }
    },
    /** The light in a picture before the film, as numbers: one array of red, green and blue per layer. Never cleaned, so it can be checked. */
    async measure(s: Scene, c: Camera, w: number, h: number, o: Options, samples: number) {
      const n = (await expose(s, c, "cinematic", w, h, o, { samples, raw: true }))!;
      try {
        const all: Float32Array[] = [];
        for (let g = 0; g < n.layers.length; g++)
          all.push(new Float32Array(await read(n.buffer, w * h * 16, g * w * h * 16)).map((v) => v / n.count));
        return all;
      } finally {
        n.destroy();
      }
    },
  };
}
