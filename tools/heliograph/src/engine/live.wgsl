// Only the preview approximates ambient light. Cinematic already traces the missing directions.
fn ambientVisibility(p: vec3f, n: vec3f) -> f32 {
  if (F.features.x <= 0.) { return 1.; }
  let i = f32(F.n); let r = sqrt((i + .5)/8.);
  let phi = 2.*PI*fract(i*.618034 + hash(vec3i(floor(p*320.))));
  let d = basis(n)*vec3f(r*cos(phi),r*sin(phi),sqrt(max(0.,1. - r*r)));
  let h = shoot(p + n*.001,d,F.features.x,true);
  return .22 + .78*smoothstep(0.,F.features.x,h.t);
}
fn lit(t: u32, p: vec3f, s: Surface, view: vec3f, dist: f32) -> vec3f {
  let lamp = things[t].lamp; let glow = s.glow*select(vec3f(1), F.gain[layerOf(max(lamp, 1u) - 1u)].rgb, lamp > 0u); let chosen = t + 1u == F.chosen; let water = u32(materials[things[t].material].a.w) == WATER;
  if (F.mode == 2u) { return s.color*2.6 + glow + select(vec3f(0), vec3f(.25, .12, .0), chosen); }
  let day = F.gain[0].rgb;
  var ambient = mix(F.horizon.rgb*.35, F.zenith.rgb, s.n.z*.5 + .5)*.55 + F.ambient.rgb;
  if (F.panorama.x > 0.) { ambient = sky(s.n)*.55; }
  let mapped = materials[things[t].material].paint.x > 0.;
  let metal = select(0.,s.metal,mapped);
  let cavity = select(1.,s.cavity,F.features.x > 0.);
  let diffuse = s.color*(1. - metal);
  let spec = mix(vec3f(.04),s.color,metal);
  let n = select(s.n,normalize(mix(s.n,s.film,s.coat)),mapped);
  var c = diffuse*day*ambient*ambientVisibility(p,s.n)*cavity + diffuse*day*F.keyColor.rgb*max(dot(s.n, F.keyFrom.xyz), 0.) + glow;
  if (mapped) {
    let env = mix(sky(reflect(-view,n)),ambient,s.rough);
    c += day*env*spec*cavity;
    let h = normalize(F.keyFrom.xyz + view);
    c += day*F.keyColor.rgb*spec*pow(max(dot(n,h),0.),2./pow(max(s.rough,.06),2.));
  }
  for (var i = 0u; i < F.lamps; i++) { let l = lamps[i]; let to = l.at - p; let d2 = dot(to, to); let k = to/sqrt(d2); c += F.gain[l.flags >> 1u].rgb*l.color/max(d2, .02)*(diffuse/PI*max(dot(s.n, k), 0.) + spec*pow(max(dot(n, normalize(k + view)), 0.), 2./pow(max(s.rough, .1), 2.))); }
  let shine = select(s.coat*.5, 1., water); if (shine > 0.) { let f = .02 + .98*pow(1. - max(dot(s.n, view), 0.), 5.); let r = reflect(-view, s.n); c = mix(c, day*sky(vec3f(r.xy, abs(r.z))), f*shine); }
  let fog = 1. - exp(-thick(F.eye.xyz, -view, dist)); return mix(c, day*F.horizon.rgb*.9, fog) + select(vec3f(0), vec3f(.10, .05, .0), chosen);
}
fn behind(d: vec3f) -> vec3f { let c = sky(d)*F.gain[0].rgb; return select(mix(F.gain[0].rgb*F.horizon.rgb*.9, c, exp(-thick(F.eye.xyz, d, 6000.))), c, F.mode == 2u); }
@compute @workgroup_size(8, 8) fn live(@builtin(global_invocation_id) id: vec3u) {
  let px = vec2u(id.x, id.y + F.row); if (px.x >= F.size.x || px.y >= F.size.y) { return; }
  let rd = ray(px, fract(vec2f(.5) + f32(F.n)*vec2f(.7548777, .5698403))); let h = shoot(F.eye.xyz, rd, 6000., false); var c: vec3f;
  if (h.thing == NONE) { c = behind(rd); } else { let q = look(F.eye.xyz, rd, h, h.t); c = lit(h.thing, q.p, q.s, -rd, h.t); }
  // Smoothed one picture at a time, so an edge beside a lamp comes out even.
  into(px.y*F.size.x + px.x, vec4f(min(c, vec3f(1.2/F.exposure)), 1.));
}
