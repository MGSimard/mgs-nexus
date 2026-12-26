import type { Reference } from "@/lib/references";

type Row = readonly number[];
type Image = Reference["sections"][number]["images"][number];

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Layout {
  boxes: Box[];
  height: number;
}

const GAP = 4;
const LEAD_SHARE = 0.52;
const ROWS_BESIDE_LEAD = 2.4;
const IMAGES_PER_LEAD = 4;
const WIDE = { width: 1600, leadHeight: 480 };
const NARROW = { width: 390, rowHeight: 110 };

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const ratioOf = ({ src }: Image) => Math.min(3.2, Math.max(0.5, src.width / src.height));

const splitRows = (ratios: Row, count: number) => {
  const share = sum(ratios) / count;
  const rows = Array.from({ length: count }, (): number[] => []);
  let passed = 0;
  for (const ratio of ratios) {
    rows[Math.min(count - 1, Math.floor((passed + ratio / 2) / share))]!.push(ratio);
    passed += ratio;
  }
  return rows.filter((row) => row.length);
};

const stackRows = (rows: readonly Row[], width: number, left = 0): Layout => {
  let y = 0;
  const boxes = rows.flatMap((row) => {
    const h = (width - GAP * (row.length - 1)) / sum(row);
    let x = left;
    const placed = row.map((ratio) => {
      const box = { x, y, w: ratio * h, h };
      x += box.w + GAP;
      return box;
    });
    y += h + GAP;
    return placed;
  });
  return { boxes, height: y - GAP };
};

const leadWidth = (lead: number, rows: readonly Row[], width: number) => {
  const slope = sum(rows.map((row) => 1 / sum(row)));
  const gaps = GAP * (rows.length - 1) - sum(rows.map((row) => (GAP * (row.length - 1)) / sum(row)));
  return ((width - GAP) * slope + gaps) / (1 / lead + slope);
};

const rowsBeside = (lead: number, others: Row) => {
  const cost = (rows: readonly Row[]) => {
    const width = leadWidth(lead, rows, WIDE.width);
    return (
      Math.abs(width / WIDE.width - LEAD_SHARE) * 4 +
      Math.abs(Math.log(rows.length / ROWS_BESIDE_LEAD)) +
      Math.max(0, width / lead / WIDE.leadHeight - 1) * 8
    );
  };
  return others.map((_, i) => splitRows(others, i + 1)).reduce((best, rows) => (cost(rows) < cost(best) ? rows : best));
};

const wideLayout = (lead: number, others: Row, leadOnRight: boolean) => {
  if (!others.length) return (width: number) => stackRows([[lead]], width);
  const rows = rowsBeside(lead, others);
  return (width: number): Layout => {
    const big = leadWidth(lead, rows, width);
    const beside = width - GAP - big;
    const first = stackRows([[lead]], big, leadOnRight ? beside + GAP : 0);
    const rest = stackRows(rows, beside, leadOnRight ? 0 : big + GAP);
    return { boxes: [...first.boxes, ...rest.boxes], height: first.height };
  };
};

const narrowLayout = (lead: number, others: Row) => {
  const count = Math.round((sum(others) * NARROW.rowHeight) / NARROW.width);
  const rows = others.length ? splitRows(others, Math.min(others.length, Math.max(1, count))) : [];
  return (width: number) => stackRows([[lead], ...rows], width);
};

const length = (atZero: number, atOne: number) =>
  `calc(${((atOne - atZero) * 100).toFixed(4)}cqi + ${atZero.toFixed(2)}px)`;

const toCss = (layout: (width: number) => Layout, prefix: string) => {
  const [zero, one] = [layout(0), layout(1)];
  return {
    height: `--${prefix}h:${length(zero.height, one.height)}`,
    boxes: zero.boxes.map((from, i) => {
      const to = one.boxes[i]!;
      const styles = (["x", "y", "w", "h"] as const).map((key) => `--${prefix}${key}:${length(from[key], to[key])}`);
      return { style: styles.join(";"), share: (to.w - from.w).toFixed(4) };
    }),
  };
};

const blocksOf = <T extends Image>(images: readonly T[]) => {
  const picks = images.filter(({ cover }) => cover).sort((a, b) => a.cover! - b.cover!);
  const ranked = [...picks, ...images.filter(({ cover }) => !cover)];
  const count = Math.max(1, Math.min(picks.length, Math.floor(images.length / IMAGES_PER_LEAD)));
  const others = ranked.slice(count);
  const start = (i: number) => Math.round((i * others.length) / count);
  return ranked.slice(0, count).map((lead, i) => [lead, ...others.slice(start(i), start(i + 1))]);
};

export const weave = ({ sections }: Reference) => {
  let position = 0;
  let turn = 0;
  return sections.map(({ title, links, images }) => ({
    title,
    links,
    blocks: blocksOf(images.map((image) => ({ ...image, position: ++position }))).map((block) => {
      const ratios = block.map(ratioOf);
      const [lead, ...others] = ratios as [number, ...number[]];
      const wide = toCss(wideLayout(lead, others, turn++ % 2 === 1), "");
      const narrow = toCss(narrowLayout(lead, others), "n");
      return {
        style: `${wide.height};${narrow.height}`,
        images: block.map(({ src, alt, position: at }, i) => ({
          src,
          alt,
          position: at,
          /** Its box has its shape. A very wide or very tall image has space left around it. */
          fills: ratios[i] === src.width / src.height,
          style: `${wide.boxes[i]!.style};${narrow.boxes[i]!.style}`,
          // The Tower takes 4rem of the window, and 3rem when it's narrow.
          sizes: `(width >= 52rem) calc(${wide.boxes[i]!.share} * (100vw - 4rem)), calc(${narrow.boxes[i]!.share} * (100vw - 3rem))`,
        })),
      };
    }),
  }));
};
