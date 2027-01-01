// Puts a finished picture on the screen: film for the cinematic one, and optionally 256 colours for the 1997 one.
struct Show { size: vec2f, lightA: vec2f, lightB: vec2f, split: f32, exposure: f32, old: f32, fine: f32, countA: f32, countB: f32, layers: f32, greys: f32, bloom: f32, aces: f32, gain: array<vec4f, 8>, glare: f32 }
@group(0) @binding(0) var<uniform> S: Show;
@group(0) @binding(1) var<storage, read> A: array<vec4f>;   // classic, one layer after the other
@group(0) @binding(2) var<storage, read> B: array<vec4f>;   // cinematic
@group(0) @binding(3) var<storage, read> palette: array<vec4f, 256>;
@group(0) @binding(4) var<storage, read> halo: array<vec4f>;
@group(1) @binding(0) var<storage, read_write> result: array<vec4f>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i & 1u)*4. - 1., f32(i >> 1u)*4. - 1., 0., 1.); }
fn encode(c: vec3f) -> vec3f { return select(1.055*pow(max(c, vec3f(1e-8)), vec3f(1./2.4)) - .055, c*12.92, c < vec3f(.0031308)); }
/**
 * Bends any brightness into what a screen can show. The curve works on the strongest of the three colours and carries the
 * other two along, so a red lamp stays red however bright it is. A curve on each colour alone turns every bright lamp white.
 */
fn film(c: vec3f) -> vec3f {
  if (S.aces > .5) {
    // Fitted ACES RRT and sRGB display transform. The display transfer function follows downsampling.
    let v = mat3x3f(vec3f(.59719,.076,.0284), vec3f(.35458,.90834,.13383), vec3f(.04823,.01566,.83777))*c;
    let fit = (v*(v + .0245786) - .000090537)/(v*(.983729*v + .432951) + .238081);
    return clamp(mat3x3f(vec3f(1.60475,-.10208,-.00327), vec3f(-.53108,1.10813,-.07276), vec3f(-.07367,-.00605,1.07602))*fit, vec3f(0), vec3f(1));
  }
  let m = max(c.x, max(c.y, c.z)); if (m <= 1e-7) { return vec3f(0); } let k = pow(m, 1.32); let y = k/(k + .58);
  // Very bright light still loses some colour, as it does to the eye: up to two fifths of it, over six stops.
  return y*pow(max(c/m, vec3f(1e-4)), vec3f(1. - .4*smoothstep(0., 6., log2(m))));
}
fn bayer(p: vec2u) -> f32 { var v = 0u; var q = p; var x = q.x ^ q.y; v = ((x & 1u) << 5u) | ((q.y & 1u) << 4u) | ((x & 2u) << 2u) | ((q.y & 2u) << 1u) | ((x & 4u) >> 1u) | ((q.y & 4u) >> 2u); return f32(v)/64. - .5; }
fn classicAt(uv: vec2f) -> vec3f { let q = vec2u(uv*S.lightA); var c = vec3f(0); for (var g = 0u; g < u32(S.layers); g++) { c += A[(g*u32(S.lightA.y) + q.y)*u32(S.lightA.x) + q.x].rgb*S.gain[g].rgb; } c *= S.exposure/S.countA; c = pow(max(c/max(1., max(c.x, max(c.y, c.z))), vec3f(0)), vec3f(1./2.2)); if (S.old < .5) { return c; } c += bayer(q)*.055; var best = 9.; var o = c; for (var i = 0u; i < 256u; i++) { let d = palette[i].rgb - c; let e = dot(d*d, vec3f(.3, .55, .15)); if (e < best) { best = e; o = palette[i].rgb; } } return o; }
/** The light desk: every layer times its slider. */
fn lightAt(q: vec2u) -> vec3f { var c = vec3f(0); for (var g = 0u; g < u32(S.layers); g++) { c += B[(g*u32(S.lightB.y) + q.y)*u32(S.lightB.x) + q.x].rgb*S.gain[g].rgb; } return c*S.exposure/S.countB; }
fn haloSize() -> vec2u { return (vec2u(S.lightB) + 1u)/2u; }
fn readHalo(q: vec2i) -> vec3f {
  let size = haloSize(); let p = vec2u(clamp(q, vec2i(0), vec2i(size) - 1));
  return halo[p.y*size.x + p.x].rgb;
}
@compute @workgroup_size(8, 8) fn highlights(@builtin(global_invocation_id) id: vec3u) {
  let size = haloSize(); if (any(id.xy >= size)) { return; }
  var sum = vec3f(0);
  for (var i = 0u; i < 4u; i++) {
    let q = min(2u*id.xy + vec2u(i & 1u, i >> 1u), vec2u(S.lightB) - 1u);
    let c = lightAt(q); let peak = max(max(c.x, c.y), c.z);
    sum += c*(max(0., min(peak, 64.) - .72)/max(peak, .001));
  }
  result[id.y*size.x + id.x] = vec4f(sum*.25, 1.);
}
fn diffuse(p: vec2i, axis: vec2i) -> vec3f {
  var sum = vec3f(0); var weight = 0.;
  let radius = clamp(i32(S.lightB.x*.009), 4, 32);
  for (var i = -radius; i <= radius; i++) {
    let x = f32(i)/f32(radius); let w = exp(-23.*x*x) + .16*exp(-3.*x*x);
    sum += w*readHalo(p + i*axis); weight += w;
  }
  return sum/weight;
}
@compute @workgroup_size(8, 8) fn horizontal(@builtin(global_invocation_id) id: vec3u) {
  let size = haloSize(); if (any(id.xy >= size)) { return; }
  result[id.y*size.x + id.x] = vec4f(diffuse(vec2i(id.xy), vec2i(1,0)), 1.);
}
@compute @workgroup_size(8, 8) fn vertical(@builtin(global_invocation_id) id: vec3u) {
  let size = haloSize(); if (any(id.xy >= size)) { return; }
  result[id.y*size.x + id.x] = vec4f(diffuse(vec2i(id.xy), vec2i(0,1)), 1.);
}
fn spreadLight(uv: vec2f) -> vec3f {
  if (S.bloom <= 0. && S.glare <= 0.) { return vec3f(0); }
  let p = uv*S.lightB*.5 - .5; let q = vec2i(floor(p)); let f = fract(p);
  let a = mix(readHalo(q), readHalo(q + vec2i(1,0)), f.x);
  let b = mix(readHalo(q + vec2i(0,1)), readHalo(q + vec2i(1)), f.x);
  var c = S.bloom*mix(a,b,f.y);
  if (S.glare > 0.) {
    var rays = vec3f(0); var total = 0.;
    for (var i = 1; i <= 12; i++) {
      let w = 1./f32(i + 1); let d = max(1, i32(f32(i*i)*S.lightB.x*.00021));
      let x = vec2i(d, 0); let y = vec2i(0, d);
      rays += w*(readHalo(q+x) + readHalo(q-x) + readHalo(q+y) + readHalo(q-y)); total += 4.*w;
    }
    c += S.glare*rays/total;
  }
  return c;
}
fn cinematicAt(uv: vec2f) -> vec3f {
  let glow = spreadLight(uv);
  var c = vec3f(0);
  // A picture traced finer than it's shown goes through the film first and is averaged after. The other way round, one bright point turns a whole edge jagged.
  if (S.fine > 1.) { let n = u32(S.fine); let o = vec2u(uv*S.size)*n; for (var i = 0u; i < n*n; i++) { c += film(lightAt(o + vec2u(i % n, i/n)) + glow); } return encode(c/f32(n*n)); }
  let g = uv*S.lightB - .5; let i = floor(g); let f = g - i; for (var k = 0u; k < 4u; k++) { let o = vec2f(f32(k & 1u), f32(k >> 1u)); let w = mix(1. - f, f, o); c += lightAt(vec2u(clamp(i + o, vec2f(0), S.lightB - 1.)))*w.x*w.y; } return encode(film(c + glow));
}
fn grain(p: vec2f) -> f32 { return fract(52.9829189*fract(dot(p, vec2f(.06711056, .00583715)))); }
@fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f {
  let uv = p.xy/S.size; let edge = abs(p.x - S.split*S.size.x); if (S.split > 0. && S.split < 1. && edge < 1.) { return vec4f(1); }
  // Under one step of an 8-bit colour, and different for each of the three, so fog fades without bands.
  let d = (vec3f(grain(p.xy), grain(p.yx + 71.), grain(p.xy + 113.)) + vec3f(grain(p.yx + 37.), grain(p.xy + 59.), grain(p.yx + 151.)) - 1.)/255.;
  // Five greys, evenly spaced to the eye, show whether a picture still reads without its detail and colour.
  if (S.greys > 0.) { var c = vec3f(0); if (uv.x < S.split) { c = classicAt(uv); } else { c = cinematicAt(uv); } return vec4f(vec3f((floor(clamp(dot(c, vec3f(.2126, .7152, .0722)), 0., .999)*5.) + .5)/5.), 1.); }
  if (uv.x < S.split) { return vec4f(classicAt(uv) + select(d, vec3f(0), S.old > .5), 1.); } return vec4f(cinematicAt(uv) + d, 1.);
}
