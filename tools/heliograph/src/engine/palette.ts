// Picks the 256 colours that suit a picture best, the way games of the 1990s did for each image (median cut).
type Box = [r: number, g: number, b: number, count: number][];

export function pickPalette(colours: Iterable<[number, number, number]>) {
  const bins = new Map<number, [number, number, number, number]>();
  for (const c of colours) {
    const key = (((c[0] * 31) | 0) << 10) | (((c[1] * 63) | 0) << 15) | ((c[2] * 31) | 0),
      b = bins.get(key);
    if (b) {
      b[0] += c[0];
      b[1] += c[1];
      b[2] += c[2];
      b[3]++;
    } else bins.set(key, [...c, 1]);
  }
  const count = (b: Box) => b.reduce((s, c) => s + c[3], 0);
  const spread = (b: Box) =>
    [0, 1, 2].map((k) => {
      let lo = 1,
        hi = 0;
      for (const c of b) {
        lo = Math.min(lo, c[k]!);
        hi = Math.max(hi, c[k]!);
      }
      return hi - lo;
    });
  const score = (b: Box) => (b.length < 2 ? 0 : Math.max(...spread(b)) * Math.sqrt(count(b)));
  const boxes: Box[] = [[...bins.values()].map(([r, g, b, n]) => [r / n, g / n, b / n, n])],
    scores = boxes.map(score);
  while (boxes.length < 256) {
    const i = scores.indexOf(Math.max(...scores)),
      b = boxes[i]!;
    if (!scores[i]) break;
    const s = spread(b),
      k = s.indexOf(Math.max(...s)),
      half = count(b) / 2;
    b.sort((x, y) => x[k]! - y[k]!);
    let m = 0,
      sum = 0;
    while (m < b.length - 1 && sum < half) sum += b[m++]![3];
    const l = b.slice(0, m),
      r = b.slice(m);
    boxes[i] = l;
    scores[i] = score(l);
    boxes.push(r);
    scores.push(score(r));
  }
  const out = new Float32Array(1024);
  boxes.forEach((b, i) => {
    const n = count(b) || 1;
    out.set(
      [0, 1, 2].map((k) => b.reduce((s, c) => s + c[k]! * c[3], 0) / n),
      i * 4
    );
  });
  return out;
}
