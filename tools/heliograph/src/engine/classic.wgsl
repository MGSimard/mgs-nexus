// The 1997 renderer: hard shadows, a flat fill light, perfect mirrors, and a painted glow around each lamp.
fn fogColor() -> vec3f { return F.horizon.rgb*.9; }
fn classicSurface(at: Point, v: vec3f, th: vec3f, thing: u32) {
  let s = at.s; var c = s.color*F.ambient.rgb*(.75 + .25*s.n.z); if (things[thing].lamp > 0u) { add(layerOf(things[thing].lamp - 1u), th*s.glow); } else { c += s.glow; } let start = at.p + at.face*.004; let key = dot(s.n, F.keyFrom.xyz);
  if (key > 0.) { if (clear(start, F.keyFrom.xyz, 2000.)) { c += F.keyColor.rgb*(s.color*key + .25*(1. - s.rough)*pow(max(dot(reflect(-v, s.n), F.keyFrom.xyz), 0.), 24.)); } }
  for (var i = 0u; i < F.lamps; i++) { let l = lamps[i]; let to = l.at - at.p; let d = length(to); let k = to/d; let nl = dot(s.n, k); if (nl <= 0. || l.color.r/(d*d) < 2e-4) { continue; } if (clear(start, k, d - select(l.r, .05, l.count > 0u))) { add(l.flags >> 1u, th*l.color/(d*d)*(s.color/PI*nl + .10*(1.2 - s.rough)*pow(max(dot(reflect(-v, s.n), k), 0.), 30.))); } }
  add(0u, th*c);
}
fn classicGlow(ro: vec3f, rd: vec3f, tmax: f32, th: vec3f) { for (var i = 0u; i < F.lamps; i++) { let l = lamps[i]; let to = l.at - ro; let t = dot(to, rd); if ((l.flags & 1u) > 0u || l.count > 0u || t < 0. || t > tmax + l.r) { continue; } let d = length(to - rd*t)/(t*F.right.w); let core = l.r/(t*F.right.w); let tint = l.color/max(l.color.r, 1e-4); add(l.flags >> 1u, th*tint*(.9*exp(-d*d/(.00006 + core*core*1.5)) + .22*exp(-d/.018) + .06*exp(-d/.07))); } }
@compute @workgroup_size(8, 8) fn classic(@builtin(global_invocation_id) id: vec3u) {
  let px = vec2u(id.x, id.y + F.row); if (px.x >= F.size.x || px.y >= F.size.y) { return; } let at = px.y*F.size.x + px.x; var ro = F.eye.xyz; var rd = ray(px, fract(vec2f(.5) + f32(F.n)*vec2f(.7548777, .5698403)));
  var th = vec3f(1); var far = 0.;
  for (var b = 0; b < 3; b++) {
    let h = shoot(ro, rd, 6000., false); var end = h.t; let haze = exp(-thick(ro, rd, min(end, 3000.))); classicGlow(ro, rd, end, th);
    if (h.thing == NONE) { add(0u, th*mix(fogColor(), sky(rd), exp(-thick(ro, rd, 6000.)))); break; } far += h.t; let q = look(ro, rd, h, far); add(0u, th*fogColor()*(1. - haze)); th *= haze;
    let f = .03 + .97*pow(1. - max(dot(q.s.n, -rd), 0.), 5.); let mirror = select(select(0., f*.85, q.s.coat > .25), f, q.kind == WATER); if (q.kind != WATER) { classicSurface(q, -rd, th*(1. - mirror), h.thing); } else { add(0u, th*(1. - mirror)*q.s.color); }
    if (mirror < .015) { break; } th *= mirror; rd = reflect(rd, q.s.n); if (q.kind == WATER) { rd = normalize(vec3f(rd.xy, abs(rd.z) + .0005)); } ro = q.p + q.face*.004;
  }
  keep(at);
}
