import { HALF, TALL, buildHull, type Side } from "@/lib/hull";
import { drawShell } from "@/lib/shell";

const NARROW_HALF = 18;
const SCROLL_TURN = 0.0034;
// Goes on for longer than the five seconds of motion WCAG 3.0 allows. That's accepted for this scene, and reduced
// motion stops it.
const DRIFT_TURN = 0.00011;
// At rest the drift is too slow to need more than about ten frames a second.
const RESTING_FRAME = 95;

interface Tool {
  link: Element | null;
  retired: boolean;
  over: boolean;
  focused: boolean;
  level: number;
}

const channel = (value: number) => {
  const v = Math.min(1, Math.max(0, value));
  return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
};

const oklch = (l: number, c: number, h: number) => {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const bytes = new Uint8ClampedArray([
    channel(4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z),
    channel(-1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z),
    channel(-0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z),
    255,
  ]);
  return new Uint32Array(bytes.buffer)[0] ?? 0;
};

const RED = Uint32Array.of(
  0,
  oklch(0.27, 0.08, 25),
  oklch(0.36, 0.12, 26),
  oklch(0.46, 0.16, 26),
  oklch(0.55, 0.19, 26),
  oklch(0.64, 0.2, 26),
  oklch(0.74, 0.16, 30),
  oklch(0.88, 0.07, 50)
);
const PALE = Uint32Array.of(0, ...[0.32, 0.43, 0.55, 0.67, 0.79, 0.9, 0.99].map((l) => oklch(l, 0.008, 40)));
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => ((v + 0.5) / 16 - 0.5) * 0.8);

const sheet = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

const openField = (node: Element, before: number, sides: readonly Side[], columns: number) => {
  const canvas = node.querySelector("canvas");
  const pen = canvas?.getContext("2d");
  const tools = [...node.querySelectorAll("li")].map((item): Tool => ({
    link: item.querySelector(".tool"),
    retired: item.hasAttribute("data-retired"),
    over: false,
    focused: false,
    level: 0,
  }));
  const rows = Math.ceil(tools.length / sides.length);
  const wide = columns * sides.length;
  const tall = rows * TALL;
  const cells = sheet(wide, tall);
  const cellPen = cells.getContext("2d");
  if (!canvas || !pen || !cellPen) return;
  canvas.width = Math.round(canvas.clientWidth * devicePixelRatio);
  canvas.height = Math.round(canvas.clientHeight * devicePixelRatio);
  const size = canvas.height / tall;
  const centre = sides.length > 1 ? canvas.width / 2 : 0;
  const origin = sides.length > 1 ? centre - columns * size : 0;
  const dot = Math.max(1, Math.round(size * 0.74));
  const thin = Math.max(1, Math.round(size * 0.3));
  const mark = Math.round(size * 2);
  const image = cellPen.createImageData(wide, tall);
  const pixels = new Uint32Array(image.data.buffer);
  const mask = sheet(canvas.width, canvas.height);
  const maskPen = mask.getContext("2d");
  const strip = sheet(canvas.width, dot);
  const stripPen = strip.getContext("2d");
  for (let x = 0; x < wide; x++) stripPen?.fillRect(Math.round(origin + x * size), 0, dot, dot);
  for (let y = 0; y < tall; y++) maskPen?.drawImage(strip, 0, Math.round(y * size));

  const flush = () => {
    cellPen.putImageData(image, 0, 0);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.imageSmoothingEnabled = false;
    pen.drawImage(cells, origin, 0, wide * size, canvas.height);
    pen.globalCompositeOperation = "destination-in";
    pen.drawImage(mask, 0, 0);
    pen.globalCompositeOperation = "source-over";
  };

  const point = (local: number, side: Side, target: number, ink: string) => {
    const y = Math.round((local + 0.5) * TALL * size);
    const x = target * size;
    const left = Math.round(centre + side * x - mark / 2);
    const top = y - Math.round(mark / 2);
    const start = x + mark / 2;
    const length = canvas.width - centre - start;
    pen.clearRect(left - mark / 2, top - mark / 2, mark * 2, mark * 2);
    pen.fillStyle = ink;
    pen.fillRect(left, top, mark, mark);
    pen.fillRect(
      Math.round(side > 0 ? centre + start : centre - start - length),
      y - Math.floor(thin / 2),
      Math.round(length),
      thin
    );
  };

  return { canvas, tools, rows, before, wide, pixels, flush, point };
};

let rolled: number | undefined;
let drifted = 0;

const rollWreck = (main: HTMLElement, narrow: boolean) => {
  const sides: readonly Side[] = narrow ? [1] : [-1, 1];
  const columns = narrow ? NARROW_HALF : HALF;
  const scale = HALF / columns;
  const fields: NonNullable<ReturnType<typeof openField>>[] = [];
  let total = 0;
  for (const node of main.querySelectorAll(".field")) {
    const field = openField(node, total, sides, columns);
    if (!field) continue;
    fields.push(field);
    total += field.rows;
  }
  const hull = buildHull(total);
  const targets = Array.from({ length: total }, (_, row) => Math.round(hull.targetAt(row) / scale));
  const tools = fields.flatMap((field) => field.tools);
  const byLink = new Map(tools.map((tool) => [tool.link, tool]));
  const ink = getComputedStyle(main).getPropertyValue("--ink");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stop = new AbortController();
  const { signal } = stop;
  let last = performance.now();
  let due = 0;
  let frame = 0;
  let moving = false;
  const scroller = main.closest("[data-page-scroll]");
  const scrolled = () => scrollY + (scroller?.scrollTop ?? 0);
  let painted = scrolled();

  // Draws the screen and half a screen on either side. Drawing the whole ship every frame dropped frames on slow
  // processors.
  const paint = (now: number, ahead = calm ? Infinity : innerHeight / 2) => {
    const elapsed = Math.min(100, Math.max(0, now - last));
    const step = moving ? elapsed : Math.min(16, elapsed);
    last = now;
    painted = scrolled();
    moving = false;
    for (const tool of tools) {
      const goal = Number(tool.over || tool.focused);
      if (tool.level === goal) continue;
      moving = true;
      const next = calm ? goal : tool.level + (goal - tool.level) * (1 - Math.exp(-step / 60));
      tool.level = Math.abs(goal - next) < 0.01 ? goal : next;
    }
    const goal = painted * SCROLL_TURN;
    const from = rolled ?? goal - 2.6;
    rolled = from + (goal - from) * (1 - Math.exp(-step / 170));
    drifted += elapsed * DRIFT_TURN;
    if (Math.abs(goal - rolled) > 0.01) moving = true;
    due = moving ? now : now + RESTING_FRAME;
    const angle = calm ? 0.6 : rolled + drifted;
    for (const { canvas, tools: own, rows, before, wide, pixels, flush, point } of fields) {
      const box = canvas.getBoundingClientRect();
      const each = box.height / rows;
      const start = Math.max(0, Math.floor((-ahead - box.top) / each));
      const end = Math.min(rows, Math.ceil((innerHeight + ahead - box.top) / each));
      if (start >= end) continue;
      for (let local = start; local < end; local++) {
        const row = before + local;
        const target = targets[row] ?? 0;
        hull.turnRow(row, angle);
        for (const [s, side] of sides.entries()) {
          const first = local * sides.length;
          const tool = own[first + s] ?? own[first];
          const reach = (tool?.level ?? 0) * columns * 1.1;
          const retired = tool?.retired ?? false;
          for (let x = 0; x < columns; x++) {
            const column = narrow ? x : side > 0 ? columns + x : columns - 1 - x;
            const lights = hull.lightColumn(row, side, side * (x + 0.5) * scale, retired);
            const palette = Math.abs(x - target) < reach ? PALE : RED;
            let at = local * TALL * wide + column;
            for (let line = 0; line < TALL; line++, at += wide) {
              const light = lights[line] ?? 0;
              const dither = DITHER[(line % 4) * 4 + (column % 4)] ?? 0;
              const level = light > 0 ? Math.min(7, Math.max(0, Math.round(light * 6.2 + dither))) : 0;
              pixels[at] = palette[level] ?? 0;
            }
          }
        }
      }
      flush();
      for (const [index, { retired }] of own.entries()) {
        if (retired) continue;
        const local = Math.floor(index / sides.length);
        point(local, sides[index % sides.length] ?? 1, targets[before + local] ?? 0, ink);
      }
    }
  };

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    if (now >= due || scrolled() !== painted) paint(now);
  };

  const light = (target: EventTarget | null, by: "over" | "focused", on: boolean) => {
    const tool = target instanceof Element ? byLink.get(target.closest(".tool")) : undefined;
    if (!tool || tool[by] === on) return;
    tool[by] = on;
    due = 0;
    if (calm) paint(performance.now());
  };

  main.addEventListener(
    "pointerover",
    ({ pointerType, target }) => {
      if (pointerType === "mouse") light(target, "over", true);
    },
    { signal }
  );
  main.addEventListener(
    "pointerout",
    ({ target, relatedTarget }) => {
      const link = target instanceof Element ? target.closest(".tool") : null;
      if (relatedTarget instanceof Node && link?.contains(relatedTarget)) return;
      light(target, "over", false);
    },
    { signal }
  );
  main.addEventListener(
    "focusin",
    ({ target }) => {
      if (target instanceof Element && target.matches(":focus-visible")) light(target, "focused", true);
    },
    { signal }
  );
  main.addEventListener("focusout", ({ target }) => light(target, "focused", false), { signal });

  // The whole ship once, so scrolling fast never reaches an empty row.
  paint(last, Infinity);
  if (!calm) frame = requestAnimationFrame(loop);

  return () => {
    stop.abort();
    cancelAnimationFrame(frame);
  };
};

export const drawStack = (main: HTMLElement) => {
  const narrow = matchMedia("(width < 64rem)").matches;
  drawShell(main);
  return rollWreck(main, narrow);
};
