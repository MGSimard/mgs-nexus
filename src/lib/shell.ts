import { hash } from "@/lib/hash";

const CELL = 0.75;
const PLATE = 4;
const ROOM = 2.25 / CELL;
const STEP = 4 / CELL;
const BAND = 11 / CELL;
const SWAY = 8;
const EDGE = 0.45;

interface Sheet {
  name: string;
  step: number;
  seed: number;
}

const SHEETS: readonly Sheet[] = [
  { name: "slats", step: 0, seed: 3 },
  { name: "mesh", step: 1, seed: 2 },
  { name: "surface", step: 2, seed: 1 },
];

const wave = (row: number, step: number, seed: number) => {
  const at = row / step;
  const from = Math.floor(at);
  const t = at - from;
  const ease = t * t * (3 - 2 * t);
  return hash(from, seed, 501) * (1 - ease) + hash(from + 1, seed, 501) * ease;
};

const wander = (row: number, seed: number) => (wave(row, 26, seed) * 0.7 + wave(row, 9, seed + 7) * 0.3) * SWAY;

const wear = (column: number, row: number, seed: number) =>
  (hash(Math.floor(column / PLATE), Math.floor(row / PLATE), seed, 71) * 0.5 +
    hash(Math.floor(column / 3), Math.floor(row / 3), seed, 72) * 0.32 +
    hash(column, row, seed, 73) * 0.18 -
    0.5) *
  EDGE *
  2;

const sideOf = (room: number) => {
  const space = Math.max(0, room);
  return { step: Math.min(STEP, space * 0.16), sway: Math.min(1, (space * 0.3) / SWAY) };
};

const bandOf = (space: number) => Math.max(1, Math.min(space * 0.85, BAND));

const textBox = (node: Element) => {
  const range = document.createRange();
  range.selectNodeContents(node);
  return range.getBoundingClientRect();
};

export const drawShell = (main: HTMLElement) => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches || !CSS.supports("animation-timeline: scroll()");
  const frame = main.getBoundingClientRect();
  // The Menu shrinks the page while it's open, so its scale is divided out of everything measured here.
  const zoom = frame.width / main.offsetWidth;
  const cell = CELL * parseFloat(getComputedStyle(document.documentElement).fontSize) * zoom;
  const width = frame.width / cell;
  const height = frame.height / cell;
  const travel = Math.max(0, main.offsetHeight - innerHeight);
  const boxes = [
    ...[...main.querySelectorAll("h2, .logo, .field canvas")].map((node) => node.getBoundingClientRect()),
    ...[...main.querySelectorAll(".name, .use, .tag")].map(textBox),
  ];
  const left = (Math.min(...boxes.map((box) => box.left)) - frame.left) / cell - ROOM;
  const right = (Math.max(...boxes.map((box) => box.right)) - frame.left) / cell + ROOM;
  const top = (Math.min(...boxes.map((box) => box.top)) - frame.top) / cell - ROOM;
  const bottom = (Math.max(...boxes.map((box) => box.bottom)) - frame.top) / cell + ROOM;
  const near = sideOf(left);
  const far = sideOf(width - right);
  const lift = Math.min(STEP * 0.6, top * 0.23);
  main.style.setProperty("--travel", `${travel}px`);

  for (const { name, step, seed } of SHEETS) {
    const sheet = main.querySelector<SVGSVGElement>(`svg.${name}`);
    if (!sheet) continue;
    const extra = still
      ? 0
      : ((Number(getComputedStyle(sheet).getPropertyValue("--speed")) - 1) * travel * zoom) / cell;
    const columns = Math.ceil(width);
    const rows = Math.ceil(height + extra);
    const first = Math.max(0, Math.round(top - step * lift));
    const last = Math.round(bottom + extra + step * lift);
    let d = "";
    for (let row = 0; row < rows; row++) {
      const inside = Math.min(last, Math.max(first, row));
      const from = Math.max(0, left - step * near.step - wander(inside, seed) * near.sway);
      const to = Math.min(width, right + step * far.step + wander(inside, seed + 3) * far.sway);
      const rise = Math.max(0, first - row) / bandOf(first) + Math.max(0, row - last) / bandOf(rows - 1 - last);
      let start = -1;
      for (let column = 0; column <= columns; column++) {
        const side = Math.max(0, from - column - 1) / bandOf(from) + Math.max(0, column - to) / bandOf(columns - to);
        const past = Math.hypot(side, rise);
        const solid = column < columns && past > 0 && (past > EDGE * 2 || past + wear(column, row, seed) > EDGE);
        if (solid && start < 0) start = column;
        if (!solid && start >= 0) {
          d += `M${start} ${row}H${column}v1H${start}z`;
          start = -1;
        }
      }
    }
    sheet.setAttribute("viewBox", `0 0 ${columns} ${rows}`);
    sheet.style.width = `${columns * CELL}rem`;
    sheet.style.height = `${rows * CELL}rem`;
    sheet.querySelector(".tear")?.setAttribute("d", d);
  }
};
