// Finds what a ray hits. This is the only file that knows how the tree works, so a native renderer with ray tracing hardware replaces this one and keeps the rest.
const NONE = 0xffffffffu;
struct Hit { t: f32, thing: u32, tri: u32, b: vec2f }
fn enter(n: u32, o: vec3f, inv: vec3f, tmax: f32) -> f32 { let a = (nodes[n].lo - o)*inv; let b = (nodes[n].hi - o)*inv; let lo = min(a, b); let hi = max(a, b); let t0 = max(max(lo.x, lo.y), max(lo.z, 0.)); let t1 = min(min(hi.x, hi.y), min(hi.z, tmax)); return select(1e30, t0, t0 <= t1); }
fn inverse3(d: vec3f) -> vec3f { return 1./select(d, vec3f(1e-9), abs(d) < vec3f(1e-9)); }
// `anyHit` stops at the first thing in the way, which is all a shadow needs. `hidden` things cast no shadow in the 1997 renderer, whose lamps sit inside them.
fn shoot(ro: vec3f, rd: vec3f, tmax: f32, anyHit: bool) -> Hit {
  var h = Hit(tmax, NONE, 0u, vec2f(0)); var stack: array<u32, 56>; var sp = 0u; var node = F.tree; var o = ro; var d = rd; var inv = inverse3(d); var inside = NONE; var base = 0u;
  for (var guard = 0; guard < 4096; guard++) {
    let n = nodes[node]; var down = false;
    if (n.count == 0u) {
      let a = enter(n.first, o, inv, h.t); let b = enter(n.first + 1u, o, inv, h.t); let near = select(n.first + 1u, n.first, a <= b);
      if (min(a, b) < 1e29) { if (max(a, b) < 1e29) { stack[sp] = select(n.first, n.first + 1u, a <= b); sp++; } node = near; down = true; }
    } else if (inside == NONE) {
      let t = n.first; if (!(anyHit && F.mode == 4u && things[t].hidden == 1u)) { o = toLocal(t, ro); let e = vec4f(rd, 0.); d = e*things[t].inv; inv = inverse3(d); inside = t; base = sp; node = things[t].root; if (enter(node, o, inv, h.t) < 1e29) { down = true; } }
    } else {
      for (var i = n.first; i < n.first + n.count; i++) {
        let a = verts[tris[i*3u]].p; let e1 = verts[tris[i*3u + 1u]].p - a; let e2 = verts[tris[i*3u + 2u]].p - a; let p = cross(d, e2); let det = dot(e1, p); if (abs(det) < 1e-14) { continue; }
        let s = o - a; let u = dot(s, p)/det; if (u < 0. || u > 1.) { continue; } let q = cross(s, e1); let v = dot(d, q)/det; if (v < 0. || u + v > 1.) { continue; } let t = dot(e2, q)/det;
        if (t > 1e-5 && t < h.t) {
          if (things[inside].cutout != 0u && openAt(inside, i, o + t*d, vec2f(u, v))) { continue; }
          h = Hit(t, inside, i, vec2f(u, v)); if (anyHit) { return h; }
        }
      }
    }
    if (down) { continue; }
    if (inside != NONE && sp == base) { inside = NONE; o = ro; d = rd; inv = inverse3(d); }
    if (sp == 0u) { break; } sp--; node = stack[sp];
  }
  return h;
}
fn clear(p: vec3f, dir: vec3f, dist: f32) -> bool { return shoot(p, dir, dist, true).thing == NONE; }
