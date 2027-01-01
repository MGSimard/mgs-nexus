// Wireframe and Grey box, drawn as plain triangles.
struct V { @builtin(position) pos: vec4f, @location(0) world: vec3f, @location(1) bary: vec3f, @location(2) @interpolate(flat) thing: u32 }
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) thing: u32) -> V {
  let v = verts[tris[i]]; let p = toWorld(thing, v.p); let e = p - F.eye.xyz; let c = i % 3u; var o: V;
  o.pos = vec4f(dot(e, F.right.xyz)/F.right.w, dot(e, F.up.xyz)/F.up.w, .05, dot(e, F.fwd.xyz)); o.world = p; o.bary = vec3f(f32(c == 0u), f32(c == 1u), f32(c == 2u)); o.thing = thing; return o;
}
@fragment fn fs(v: V, @builtin(front_facing) front: bool) -> @location(0) vec4f {
  if (v.world.z > F.cut) { discard; }
  let w = fwidth(v.bary); let toEye = F.eye.xyz - v.world; let dist = length(toEye); let chosen = v.thing + 1u == F.chosen; let flatN = normalize(cross(dpdx(v.world), dpdy(v.world))); let m = materials[things[v.thing].material];
  if (F.mode == 0u) {
    let a = v.bary/max(w, vec3f(1e-6)); let edge = 1. - smoothstep(.4, 1.3, min(a.x, min(a.y, a.z))); let crowd = clamp(max(w.x, max(w.y, w.z))*2.2, 0., 1.); let line = max(edge*(1. - crowd*.8), crowd*.28); if (line < .05) { discard; }
    let ink = select(mix(vec3f(.52, .74, .86), vec3f(.20, .30, .38), smoothstep(5., 60., dist)), vec3f(1., .62, .25), chosen); return vec4f(ink*line, line);
  }
    let n = flatN*sign(dot(flatN, toEye)); let l = .42 + .30*n.z + .16*n.x - .12*n.y; let g = abs(fract(v.world - .5 + n*.001) - .5)/max(fwidth(v.world), vec3f(1e-5)); let skip = vec3f(abs(n) > vec3f(.9)); let near = min(g.x + skip.x*99., min(g.y + skip.y*99., g.z + skip.z*99.));
    let lines = (1. - smoothstep(0., 1.2, near))*(1. - smoothstep(12., 45., dist)); let tint = select(select(vec3f(1), vec3f(.62, .80, .92), u32(m.a.w) == WATER), vec3f(1.25, .85, .5), chosen); return vec4f(pow(max(l, .08)*tint*(1. - lines*.28), vec3f(1./1.5)), 1.);
}
@vertex fn backVs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i & 1u)*4. - 1., f32(i >> 1u)*4. - 1., 0., 1.); }
@fragment fn backFs(@builtin(position) p: vec4f) -> @location(0) vec4f {
  return select(vec4f(.20, .22, .25, 1.), vec4f(.035, .042, .05, 1.), F.mode == 0u);
}
