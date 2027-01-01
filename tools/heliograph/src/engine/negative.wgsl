// Turns traced light into a clean negative: the average light of every layer, with the grain taken out.
// Each layer is cleaned alone, so the light desk can mix them afterwards. A pixel only borrows from neighbours that look like
// the same surface and whose light differs by less than the noise explains. With more samples it borrows less, so detail is never
// smeared in a finished picture (edge-avoiding à-trous filter guided by variance, as in SVGF).
struct Clean { size: vec2u, row: u32, rows: u32, layer: u32, layers: u32, n: f32, step: i32, out: u32 }
@group(0) @binding(0) var<uniform> C: Clean;
@group(0) @binding(1) var<storage, read> light: array<vec4f>;
@group(0) @binding(2) var<storage, read> a: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> b: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> halves: array<u32>;
fn at(p: vec2i) -> u32 { let q = vec2u(clamp(p, vec2i(0), vec2i(C.size) - 1)); return q.y*C.size.x + q.x; }
fn whole() -> u32 { return C.size.x*C.size.y; }
fn bright(c: vec3f) -> f32 { return dot(c, vec3f(.2126, .7152, .0722)); }
fn here(id: vec3u) -> vec2i { return vec2i(i32(id.x), i32(id.y + C.row)); }
fn outside(p: vec2i) -> bool { return u32(p.x) >= C.size.x || u32(p.y) >= min(C.size.y, C.row + C.rows); }

/** The average, and how far off that average probably is. */
@compute @workgroup_size(8, 8) fn begin(@builtin(global_invocation_id) id: vec3u) {
  let p = here(id); if (outside(p)) { return; } let o = C.layer*whole(); let v = light[o + at(p)]/C.n; let m = bright(v.rgb); var off = max(v.w - m*m, 0.)/max(C.n - 1., 1.);
  // The first few samples can't tell how noisy they are. The neighbours can.
  if (C.n < 8.) { var s = 0.; var s2 = 0.; for (var j = -2; j <= 2; j++) { for (var i = -2; i <= 2; i++) { let l = bright(light[o + at(p + vec2i(i, j))].rgb)/C.n; s += l; s2 += l*l; } } s /= 25.; off = max(off, max(s2/25. - s*s, 0.)); }
  b[at(p)] = vec4f(v.rgb, off);
}
/** One pass over neighbours `step` pixels apart. Five passes, each twice as wide, reach 62 pixels away. */
@compute @workgroup_size(8, 8) fn sweep(@builtin(global_invocation_id) id: vec3u) {
  let p = here(id); if (outside(p)) { return; } let o = C.layers*whole(); let i0 = at(p); let c = a[i0]; let m = bright(c.rgb);
  let color = light[o + i0]/C.n; let g = light[o + whole() + i0]/C.n;
  // How fast the distance changes from pixel to pixel, so a floor seen from low down isn't taken for a hundred steps.
  let slope = vec2f(light[o + whole() + at(p + vec2i(1, 0))].w - light[o + whole() + at(p - vec2i(1, 0))].w, light[o + whole() + at(p + vec2i(0, 1))].w - light[o + whole() + at(p - vec2i(0, 1))].w)*.5/C.n;
  var noise = 0.; for (var j = -1; j <= 1; j++) { for (var i = -1; i <= 1; i++) { noise += a[at(p + vec2i(i, j))].w*f32((2 - abs(i))*(2 - abs(j)))/16.; } }
  // `w` of the colour is how much lamp the camera sees here. The rim of a lamp looks like noise, and only this tells them apart.
  let soft = 1./(3.2*sqrt(noise) + 1e-5); var sum = vec4f(c.rgb, c.w)*.140625; var all = .140625; sum.w = c.w*.140625*.140625;
  for (var j = -2; j <= 2; j++) { for (var i = -2; i <= 2; i++) {
    if (i == 0 && j == 0) { continue; } let q = p + vec2i(i, j)*C.step; if (q.x < 0 || q.y < 0 || q.x >= i32(C.size.x) || q.y >= i32(C.size.y)) { continue; } let k = at(q); let d = a[k];
    let e = light[o + whole() + k]/C.n; let dc = light[o + k]/C.n - color; let dn = e.xyz - g.xyz; let dz = abs(e.w - g.w)/(abs(dot(slope, vec2f(vec2i(i, j)*C.step))) + .01);
    let kernel = select(select(.0625, .25, abs(i) == 1), .375, i == 0)*select(select(.0625, .25, abs(j) == 1), .375, j == 0);
    let w = kernel*exp(-abs(bright(d.rgb) - m)*soft - dot(dc.rgb, dc.rgb)/.0004 - abs(dc.w)/.05 - dot(dn, dn)/.06 - dz); sum += vec4f(d.rgb*w, d.w*w*w); all += w;
  } }
  b[C.out + i0] = vec4f(sum.rgb/all, sum.w/(all*all));
}
/**
 * Gives back what the sweeps took too much of. Where the cleaned light differs from the samples by more than their noise
 * explains, the difference is real detail, and that share of it returns. So with more samples this ends at the plain average.
 */
@compute @workgroup_size(8, 8) fn restore(@builtin(global_invocation_id) id: vec3u) {
  let p = here(id); if (outside(p)) { return; } let o = C.layer*whole(); let i0 = at(p); let c = a[i0].rgb; var off = 0.; var apart = 0.;
  if (C.n >= 8.) { for (var j = -2; j <= 2; j++) { for (var i = -2; i <= 2; i++) { let k = at(p + vec2i(i, j)); let v = light[o + k]/C.n; let m = bright(v.rgb); let d = m - bright(a[k].rgb); off += max(v.w - m*m, 0.)/(C.n - 1.); apart += d*d; } } }
  b[C.out + i0] = vec4f(max(c + (light[o + i0].rgb/C.n - c)*clamp(1. - 1.2*off/(apart + 1e-12), 0., 1.)*select(0., 1., C.n >= 8.), vec3f(0)), 0.);
}
/** A layer as half floats for saving, one colour after the other. Two pixels share a number, so the width must be even. */
@compute @workgroup_size(8, 8) fn pack(@builtin(global_invocation_id) id: vec3u) {
  let x = id.x*2u; let y = id.y + C.row; if (x >= C.size.x || y >= min(C.size.y, C.row + C.rows)) { return; } let i = y*C.size.x + x;
  let u = min(a[C.layer*whole() + i].rgb, vec3f(65000)); let v = min(a[C.layer*whole() + i + 1u].rgb, vec3f(65000)); for (var k = 0u; k < 3u; k++) { halves[(k*whole() + i)/2u] = pack2x16float(vec2f(u[k], v[k])); }
}
@compute @workgroup_size(8, 8) fn unpack(@builtin(global_invocation_id) id: vec3u) {
  let x = id.x*2u; let y = id.y + C.row; if (x >= C.size.x || y >= min(C.size.y, C.row + C.rows)) { return; } let i = y*C.size.x + x;
  var u = vec4f(0); var v = vec4f(0); for (var k = 0u; k < 3u; k++) { let q = unpack2x16float(halves[(k*whole() + i)/2u]); u[k] = q.x; v[k] = q.y; } b[C.layer*whole() + i] = u; b[C.layer*whole() + i + 1u] = v;
}
