const HALF = 35;
const NARROW_HALF = 18;
const TALL = 20;
const PLATE = 4;

type Side = -1 | 1;

interface Pixel {
  x: number;
  y: number;
  line: number;
  row: number;
  side: Side;
  columns: number;
  wide: number;
  target: number;
  damage: number;
  retired: boolean;
}

const hash = (...parts: number[]) => {
  let h = 2166136261;
  for (const part of parts) h = Math.imul(h ^ (part + 0x9e37), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const remOf = () => parseFloat(getComputedStyle(document.documentElement).fontSize);

const sectorWidth = (row: number, columns: number) => {
  const wide = row === 0 ? 13 : 13 + Math.floor(hash(row, 81) * 11);
  return Math.max(5, Math.round((wide * columns) / HALF));
};

const targetOf = (wide: number) => Math.round(wide * 0.58);

const lightAt = ({ x, y, line, row, side, columns, wide, target, damage, retired }: Pixel) => {
  const s = side + 2;
  if (retired) {
    const chunk = hash(Math.floor(x / 3), Math.floor(y / 3), s, 83);
    if (chunk > 0.34 * (1 - (x / columns) * 0.75)) return 0;
    return hash(x, y, s, 84) < 0.72 ? 0.5 : 0;
  }
  if (x < 2) return y % 5 < 3 ? 1 : 0.3;
  if (line === TALL - 1) return 0;
  const shoulder = line < 3 || line > TALL - 5 ? Math.round(wide * hash(row, line < 3 ? 1 : 2, 82) * 0.3) : 0;
  const edge = Math.min(wide - shoulder, 3 + Math.floor(y / 2) * 2);
  if (x >= edge) {
    const loose = hash(Math.floor(x / 2), Math.floor(y / 2), s, 85) < damage * 0.2;
    return loose && hash(x, y, s, 86) < 0.75 ? 0.6 : 0;
  }
  const held = Math.abs(x - target) < 4 && Math.abs(line - TALL / 2 + 0.5) < 4;
  const hit = hash(Math.floor(x / 4), Math.floor(y / 4), s, 87) * 0.75 + hash(x, y, s, 88) * 0.25;
  if (!held && hit < damage * (0.3 + 0.7 * (x / wide))) return 0;
  if (line === 0 || line === TALL - 2 || x === edge - 1 || x === 3) return 1;
  const bay = Math.max(3, Math.round(wide / 3));
  if (x % bay === 0 || line === 6 || line === 13) return 0.85;
  const tone = hash(row, s, Math.floor(x / bay), Number(line > 6) + Number(line > 13), 89);
  if (tone > 0.7) return line % 2 ? 0.8 : 0;
  return hash(x, y, s, 90) < tone * 0.6 ? 0.6 : 0;
};

const drawWreck = (main: HTMLElement, narrow: boolean) => {
  const sides: readonly Side[] = narrow ? [1] : [-1, 1];
  const columns = narrow ? NARROW_HALF : HALF;
  const fields = [...main.querySelectorAll<HTMLElement>(".field")].map((field) => {
    const retired = [...field.querySelectorAll("li")].map((item) => item.hasAttribute("data-retired"));
    return { canvas: field.querySelector("canvas"), retired, rows: Math.ceil(retired.length / sides.length) };
  });
  const total = fields.reduce((sum, { rows }) => sum + rows, 0);
  const style = getComputedStyle(main);
  let before = 0;
  for (const { canvas, retired, rows } of fields) {
    const pen = canvas?.getContext("2d");
    if (!canvas || !pen) continue;
    const box = canvas.getBoundingClientRect();
    canvas.width = Math.round(box.width * devicePixelRatio);
    canvas.height = Math.round(box.height * devicePixelRatio);
    const size = canvas.height / (rows * TALL);
    const dot = Math.max(1, Math.round(size * 0.74));
    const thin = Math.max(1, Math.round(size * 0.3));
    const centre = narrow ? 0 : canvas.width / 2;

    pen.fillStyle = style.getPropertyValue("--steel");
    for (let at = 0; at < rows * TALL; at++) {
      const local = Math.floor(at / TALL);
      const row = before + local;
      const y = before * TALL + at;
      const wide = sectorWidth(row, columns);
      const damage = 0.04 + (y / (total * TALL)) * 0.62;
      sides.forEach((side, s) => {
        const first = local * sides.length;
        const gone = retired[first + s] ?? retired[first] ?? false;
        for (let x = 0; x < columns; x++) {
          const light = lightAt({
            x,
            y,
            line: at % TALL,
            row,
            side,
            columns,
            wide,
            target: targetOf(wide),
            damage,
            retired: gone,
          });
          if (!light) continue;
          pen.globalAlpha = light;
          pen.fillRect(Math.round(centre + (side > 0 ? x : -x - 1) * size), Math.round(at * size), dot, dot);
        }
      });
    }

    pen.globalAlpha = 1;
    retired.forEach((gone, index) => {
      const local = Math.floor(index / sides.length);
      const side = sides[index % sides.length] ?? 1;
      const target = targetOf(sectorWidth(before + local, columns)) * size;
      const y = Math.round((local + 0.5) * TALL * size);
      const mark = Math.round(size * 2);
      const leftOf = (from: number, to: number) => Math.round(side > 0 ? centre + from : centre - to);
      const left = leftOf(target - mark / 2, target + mark / 2);
      const top = y - Math.round(mark / 2);
      pen.clearRect(left - mark / 2, top - mark / 2, mark * 2, mark * 2);
      pen.fillStyle = style.getPropertyValue(gone ? "--spent" : "--ink");
      pen.fillRect(left, top, mark, mark);
      if (gone) pen.clearRect(left + thin, top + thin, mark - thin * 2, mark - thin * 2);
      const start = target + mark / 2;
      const end = narrow ? canvas.width : canvas.width / 2;
      pen.fillRect(leftOf(start, end), y - Math.floor(thin / 2), Math.round(end - start), thin);
    });
    before += rows;
  }
};

const setPath = (main: HTMLElement, name: string, d: string) =>
  main.querySelector(`path.${name}`)?.setAttribute("d", d);

const drawSheet = (main: HTMLElement, narrow: boolean) => {
  const { width, height } = main.getBoundingClientRect();
  const rem = remOf();
  const grid = (size: number) => {
    let d = "";
    for (let x = 0; x < width; x += size) d += `M${x} 0V${height}`;
    for (let y = 0; y < height; y += size) d += `M0 ${y}H${width}`;
    return d;
  };
  const ring = (x: number, y: number, r: number) =>
    `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`;
  const centre = narrow ? 0 : width / 2;
  const r = 18 * rem;
  let axis = "";
  let discs = "";
  for (let y = r * 1.1, i = 0; y < height + r * 2.6; y += r * 2.6, i++) {
    const x = centre + (i % 2 ? -24 : 24) * rem;
    axis += `M${x - r * 1.35} ${y}h${r * 2.7}M${x} ${y - r * 1.35}v${r * 2.7}`;
    discs += [1, 0.82, 0.36, 0.12].map((part) => ring(x, y, r * part)).join("");
    discs += `M${x - r * 1.12} ${y - r * 1.12}h${r * 2.24}v${r * 1.84}l${-r * 0.4} ${r * 0.4}h${-r * 1.84}z`;
  }
  setPath(main, "fine", grid(1.5 * rem));
  setPath(main, "coarse", grid(7.5 * rem));
  setPath(main, "axis", axis);
  setPath(main, "discs", discs);
};

const textBox = (node: Element) => {
  const range = document.createRange();
  range.selectNodeContents(node);
  return range.getBoundingClientRect();
};

const widen = (values: number[], reach: number, pick: (...near: number[]) => number) => {
  const near = (from: number[], i: number) => from.slice(Math.max(0, i - reach), i + reach + 1);
  const furthest = values.map((_, i) => pick(...near(values, i)));
  return furthest.map((_, i) => {
    const around = near(furthest, i);
    return around.reduce((sum, value) => sum + value, 0) / around.length;
  });
};

const drawShell = (main: HTMLElement) => {
  const frame = main.getBoundingClientRect();
  const { width, height } = frame;
  const rem = remOf();
  const cell = 0.75 * rem;
  const room = 1.25 * rem;
  const columns = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const boxes = [
    ...[...main.querySelectorAll("h2, .logo, canvas")].map((node) => node.getBoundingClientRect()),
    ...[...main.querySelectorAll(".name, .use, .tag")].map(textBox),
  ].map(({ left, right, top, bottom }) => ({
    left: left - frame.left - room,
    right: right - frame.left + room,
    top: top - frame.top - room,
    bottom: bottom - frame.top + room,
  }));
  const first = Math.max(0, Math.floor(Math.min(...boxes.map(({ top }) => top)) / cell));
  const last = Math.min(rows - 1, Math.ceil(Math.max(...boxes.map(({ bottom }) => bottom)) / cell));
  const lefts = Array.from({ length: last - first + 1 }, () => width / 2);
  const rights = [...lefts];
  for (const { left, right, top, bottom } of boxes) {
    const end = Math.min(last, Math.ceil(bottom / cell));
    for (let row = Math.max(first, Math.floor(top / cell)); row <= end; row++) {
      lefts[row - first] = Math.min(lefts[row - first] ?? left, left);
      rights[row - first] = Math.max(rights[row - first] ?? right, right);
    }
  }
  const openLeft = widen(lefts, 8, Math.min);
  const openRight = widen(rights, 8, Math.max);
  const bandOf = (space: number) => Math.max(cell, Math.min(space * 0.85, 26 * rem));

  let d = "";
  for (let row = 0; row < rows; row++) {
    const inside = Math.min(last, Math.max(first, row)) - first;
    const left = openLeft[inside] ?? 0;
    const right = openRight[inside] ?? width;
    const above = Math.max(0, first - row) * cell;
    const below = Math.max(0, row - last) * cell;
    const rise = above / bandOf(first * cell) + below / bandOf((rows - 1 - last) * cell);
    let start = -1;
    for (let column = 0; column <= columns; column++) {
      const from = column * cell;
      const to = from + cell;
      const side = Math.max(0, left - to) / bandOf(left) + Math.max(0, from - right) / bandOf(width - right);
      const out = Math.hypot(side, rise);
      const wear =
        hash(Math.floor(column / PLATE), Math.floor(row / PLATE), 71) * 0.5 +
        hash(Math.floor(column / 3), Math.floor(row / 3), 72) * 0.32 +
        hash(column, row, 73) * 0.18;
      const solid = column < columns && out > 0 && out + (wear - 0.5) * 0.9 > 0.45;
      if (solid && start < 0) start = column;
      if (!solid && start >= 0) {
        d += `M${start * cell} ${row * cell}H${from}v${cell}H${start * cell}z`;
        start = -1;
      }
    }
  }
  setPath(main, "skin", d);
};

export const drawStack = (main: HTMLElement) => {
  const narrow = matchMedia("(width < 52rem)").matches;
  drawWreck(main, narrow);
  drawSheet(main, narrow);
  drawShell(main);
};
