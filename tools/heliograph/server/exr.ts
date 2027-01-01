// Saves raw light as OpenEXR, which Blender, Photoshop and every film tool can open: half floats, one group of channels per lamp group, zipped.
import { readFile, writeFile } from "node:fs/promises";
import { promisify } from "node:util";
import { deflate, inflate } from "node:zlib";

const zip = promisify(deflate),
  unzip = promisify(inflate),
  ROWS = 16;
export interface Picture {
  w: number;
  h: number;
  layers: string[];
  note: unknown;
}
/** The channels in file order, which must be alphabetical, and where each one starts in our own data. */
const channels = (p: Picture) =>
  p.layers
    .flatMap((l, i) => ["R", "G", "B"].map((c, k) => ({ name: `${l}.${c}`, plane: i * 3 + k })))
    .sort((a, b) => (a.name < b.name ? -1 : 1));
const text = (s: string) => Buffer.from(s + "\0"),
  int = (...n: number[]) => {
    const b = Buffer.alloc(n.length * 4);
    n.forEach((v, i) => b.writeInt32LE(v, i * 4));
    return b;
  },
  float = (v: number) => {
    const b = Buffer.alloc(4);
    b.writeFloatLE(v);
    return b;
  };
const field = (name: string, type: string, data: Buffer) =>
  Buffer.concat([text(name), text(type), int(data.length), data]);

/** `data` is every layer's red, green and blue planes, one after the other. */
export async function writeExr(path: string, p: Picture, data: Buffer) {
  const list = channels(p),
    { w, h } = p,
    row = w * 2,
    plane = row * h,
    box = int(0, 0, w - 1, h - 1);
  const head = Buffer.concat([
    int(20000630, 2),
    field(
      "channels",
      "chlist",
      Buffer.concat([...list.map((c) => Buffer.concat([text(c.name), int(1, 0, 1, 1)])), Buffer.from([0])])
    ),
    field("compression", "compression", Buffer.from([3])),
    field("dataWindow", "box2i", box),
    field("displayWindow", "box2i", box),
    field("lineOrder", "lineOrder", Buffer.from([0])),
    field("pixelAspectRatio", "float", float(1)),
    field("screenWindowCenter", "v2f", Buffer.concat([float(0), float(0)])),
    field("screenWindowWidth", "float", float(1)),
    field("adventure", "string", Buffer.from(JSON.stringify(p))),
    Buffer.from([0]),
  ]);
  const starts = Array.from({ length: Math.ceil(h / ROWS) }, (_, i) => i * ROWS),
    blocks = Array.from<Buffer>({ length: starts.length });
  let next = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let b = next++; b < starts.length; b = next++) {
        const y0 = starts[b]!,
          rows = Math.min(ROWS, h - y0),
          raw = Buffer.alloc(rows * row * list.length);
        let o = 0;
        for (let y = y0; y < y0 + rows; y++)
          for (const c of list) {
            const s = c.plane * plane + y * row;
            data.copy(raw, o, s, s + row);
            o += row;
          }
        // EXR splits each number's two bytes apart and stores differences, so the zip finds more to squeeze.
        const mixed = Buffer.allocUnsafe(raw.length),
          half = (raw.length + 1) >> 1;
        for (let i = 0; i < half; i++) {
          mixed[i] = raw[i * 2]!;
          mixed[half + i] = raw[i * 2 + 1]!;
        }
        for (let i = mixed.length - 1; i > 0; i--) mixed[i] = mixed[i]! - mixed[i - 1]! + 128;
        const small = await zip(mixed, { level: 3 });
        blocks[b] = Buffer.concat([
          int(y0, Math.min(small.length, raw.length)),
          small.length < raw.length ? small : raw,
        ]);
      }
    })
  );
  const table = Buffer.alloc(starts.length * 8);
  let at = head.length + table.length;
  blocks.forEach((b, i) => {
    table.writeBigUInt64LE(BigInt(at), i * 8);
    at += b.length;
  });
  await writeFile(path, Buffer.concat([head, table, ...blocks]));
  return at;
}
/** Reads back a file that `writeExr` made. */
export async function readExr(path: string): Promise<{ picture: Picture; data: Buffer }> {
  const file = await readFile(path);
  let o = 8,
    picture: Picture | undefined;
  const word = () => {
    const e = file.indexOf(0, o),
      s = file.toString("latin1", o, e);
    o = e + 1;
    return s;
  };
  while (file[o]) {
    const name = word();
    word();
    const n = file.readInt32LE(o);
    o += 4;
    if (name === "adventure") picture = JSON.parse(file.toString("utf8", o, o + n)) as Picture;
    o += n;
  }
  o++;
  if (!picture) throw new Error("That picture wasn't saved by this tool.");
  const list = channels(picture),
    { w, h } = picture,
    row = w * 2,
    plane = row * h,
    data = Buffer.allocUnsafe(plane * list.length),
    count = Math.ceil(h / ROWS),
    from = o;
  let next = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let b = next++; b < count; b = next++) {
        const at = Number(file.readBigUInt64LE(from + b * 8)),
          y0 = file.readInt32LE(at),
          size = file.readInt32LE(at + 4),
          rows = Math.min(ROWS, h - y0),
          full = rows * row * list.length;
        let raw = file.subarray(at + 8, at + 8 + size);
        if (size < full) {
          const mixed = await unzip(raw);
          for (let i = 1; i < full; i++) mixed[i] = mixed[i - 1]! + mixed[i]! - 128;
          raw = Buffer.allocUnsafe(full);
          const half = (full + 1) >> 1;
          for (let i = 0; i < half; i++) {
            raw[i * 2] = mixed[i]!;
            raw[i * 2 + 1] = mixed[half + i]!;
          }
        }
        let q = 0;
        for (let y = y0; y < y0 + rows; y++)
          for (const c of list) {
            raw.copy(data, c.plane * plane + y * row, q, q + row);
            q += row;
          }
      }
    })
  );
  return { picture, data };
}
