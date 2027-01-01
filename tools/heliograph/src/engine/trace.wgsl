// What both renderers share: the picture they add to, the camera, and what a ray finds where it lands.
// One picture per layer: layer 0 is the sky, and each group of lamps has its own. The fourth number adds up brightness², which tells the denoiser how noisy a spot is.
// After the layers come two more: the surface's colour and how brightly it glows, then its direction and distance. The denoiser uses them to see where one thing ends and the next begins.
@group(1) @binding(0) var<storage, read_write> light: array<vec4f>;
var<private> sum: array<vec3f, 8>;
fn add(layer: u32, c: vec3f) { sum[layer] += c; }
fn into(i: u32, v: vec4f) { light[i] = select(light[i], vec4f(0), F.n == 0u) + v; }
fn keep(at: u32) { for (var g = 0u; g < F.layers; g++) { var c = sum[g]; if (!all(c == c) || top3(c) > 1e9) { c = vec3f(0); } let b = dot(c, vec3f(.2126, .7152, .0722)); into(at + g*F.size.x*F.size.y, vec4f(c, b*b)); } }
/** Which ways the image's right and top point across one triangle, from where its corners lie on the image. */
fn chartOf(tri: u32, paper: u32, b: vec2f) -> Chart {
  let i = tri*3u; let a = verts[tris[i]].p; let e1 = verts[tris[i + 1u]].p - a; let e2 = verts[tris[i + 2u]].p - a;
  let o = verts[tris[i] + paper].p.xy; let u = verts[tris[i + 1u] + paper].p.xy - o; let v = verts[tris[i + 2u] + paper].p.xy - o; let way = select(-1., 1., u.x*v.y > u.y*v.x);
  let right = (e1*v.y - e2*u.y)*way; let up = (e2*u.x - e1*v.x)*way; let r = length(right); let s = length(up); let at = paperAt(tri, paper, b);
  // A sliver has no direction of its own.
  if (min(r, s) < 1e-12) { return Chart(at, vec3f(1,0,0), vec3f(0,0,1)); } return Chart(at, right/r, up/s);
}
struct Point { p: vec3f, face: vec3f, s: Surface, kind: u32 }
fn look(ro: vec3f, rd: vec3f, h: Hit, far: f32) -> Point {
  let a = verts[tris[h.tri*3u]]; let b = verts[tris[h.tri*3u + 1u]]; let c = verts[tris[h.tri*3u + 2u]]; let inv = things[h.thing].inv; let m = mat3x3f(inv[0].xyz, inv[1].xyz, inv[2].xyz); var face = normalize(m*cross(b.p - a.p, c.p - a.p)); var n = normalize(m*(unpackNormal(a.n)*(1. - h.b.x - h.b.y) + unpackNormal(b.n)*h.b.x + unpackNormal(c.n)*h.b.y));
  if (dot(face, rd) > 0.) { face = -face; } if (dot(n, face) < 0.) { n = -n; } let p = ro + rd*h.t; var chart: Chart; let paper = things[h.thing].paper; if (paper > 0u) { chart = chartOf(h.tri, paper, h.b); }
  var s = surface(h.thing, p, n, face, far, unpackMarks(a.n)*(1. - h.b.x - h.b.y) + unpackMarks(b.n)*h.b.x + unpackMarks(c.n)*h.b.y, chart); if (dot(s.n, rd) > -.02) { s.n = normalize(s.n - rd*(dot(s.n, rd) + .02)); } if (dot(s.film, rd) > -.02) { s.film = normalize(s.film - rd*(dot(s.film, rd) + .02)); }
  return Point(p, face, s, u32(materials[things[h.thing].material].a.w));
}
fn ray(px: vec2u, j: vec2f) -> vec3f { let s = (vec2f(px) + j)/vec2f(F.size)*2. - 1.; return normalize(F.fwd.xyz + F.right.xyz*s.x*F.right.w - F.up.xyz*s.y*F.up.w); }
/** Which object each pixel shows, and how far away it is. */
@compute @workgroup_size(8, 8) fn seen(@builtin(global_invocation_id) id: vec3u) { let px = vec2u(id.x, id.y + F.row); if (px.x >= F.size.x || px.y >= F.size.y) { return; } let h = shoot(F.eye.xyz, ray(px, vec2f(.5)), 6000., false); light[px.y*F.size.x + px.x] = vec4f(select(f32(h.thing + 1u), 0., h.thing == NONE), h.t, 0., 1.); }
