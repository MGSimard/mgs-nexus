// What every mode shares: the world on the graphics card, its materials, its sky and its fog.
struct Frame {
  eye: vec4f, right: vec4f, up: vec4f, fwd: vec4f,      // right.w and up.w: half the width and height of the view at 1 m
  size: vec2u, row: u32, n: u32,
  horizon: vec4f, zenith: vec4f, keyFrom: vec4f, keyColor: vec4f, ambient: vec4f,   // .w: clouds, fog, height of the fog, -, -
  tree: u32, lamps: u32, mode: u32, chosen: u32,
  cut: f32, exposure: f32, full: f32, proof: f32,
  layers: u32, spare: vec3u, gain: array<vec4f, 8>,   // the light desk, for the live modes. The renderers keep every layer at full strength.
  lens: vec4f, panorama: vec4f, mist: vec4f, radii: vec4f, features: vec4f,
}
struct Thing { inv: mat3x4f, fwd: mat3x4f, root: u32, material: u32, first: u32, hidden: u32, power: f32, lamp: u32, seed: u32, cutout: u32, paper: u32 }   // lamp: 1 + its place in lamps, or 0. paper: how far past each corner its place on the image is, or 0
struct Material {
  a: vec4f, b: vec4f, c: vec4f, d: vec4f, glow: vec4f, // d.w anisotropy, glow.w refractive index
  normals: vec4f, decal: vec4f, rect: vec4f, weather: vec4f, medium: vec4f,
  detail: vec4f, crust: vec4f,
  paint: vec4f, response: vec4f, mapping: vec4f,
}
struct Lamp { at: vec3f, r: f32, color: vec3f, flags: u32, total: f32, first: u32, count: u32, thing: u32 }   // flags: 1 if the bulb is hidden, + 2 × its layer. count > 0: a glowing object, and its triangles in emitters
struct Emitter { tri: u32, edge: f32 }
struct Corner { p: vec3f, n: u32 }   // n: which way it faces in 22 bits, then the shade of its stone, how hollow its spot is, and how exposed
struct Node { lo: vec3f, first: u32, hi: vec3f, count: u32 }
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var<storage, read> things: array<Thing>;
@group(0) @binding(2) var<storage, read> nodes: array<Node>;
@group(0) @binding(3) var<storage, read> verts: array<Corner>;
@group(0) @binding(4) var<storage, read> tris: array<u32>;
@group(0) @binding(5) var<storage, read> materials: array<Material>;
@group(0) @binding(6) var<storage, read> lamps: array<Lamp>;
@group(0) @binding(7) var<storage, read> emitters: array<Emitter>;
@group(0) @binding(8) var images: texture_2d<f32>;
const PI = 3.14159265; const STONE = 1u; const FLOOR = 2u; const METAL = 3u; const WATER = 4u; const DOTS = 5u; const GLOW = 6u;

fn scramble(v: u32) -> u32 { var x = v; x = (x ^ (x >> 16u))*0x45d9f3bu; x = (x ^ (x >> 16u))*0x45d9f3bu; return x ^ (x >> 16u); }
fn hash(i: vec3i) -> f32 { let q = vec3u(i); return f32(scramble((q.x*73856093u) ^ (q.y*19349663u) ^ (q.z*83492791u)) >> 8u)/16777216.; }
fn noise(p: vec3f) -> f32 { let i = vec3i(floor(p)); let f = fract(p); let w = f*f*(3. - 2.*f);
  return mix(mix(mix(hash(i), hash(i + vec3i(1,0,0)), w.x), mix(hash(i + vec3i(0,1,0)), hash(i + vec3i(1,1,0)), w.x), w.y), mix(mix(hash(i + vec3i(0,0,1)), hash(i + vec3i(1,0,1)), w.x), mix(hash(i + vec3i(0,1,1)), hash(i + vec3i(1,1,1)), w.x), w.y), w.z); }
fn fbm(p0: vec3f, n: i32) -> f32 { var p = p0; var a = .5; var s = 0.; for (var i = 0; i < n; i++) { s += a*(noise(p) - .5); p = p.yzx*2.03 + 7.1; a *= .5; } return s*2.; }
fn unpackMarks(v: u32) -> vec3f { return vec3f(f32((v >> 22u) & 15u)/15., f32((v >> 26u) & 7u)/7., f32(v >> 29u)/7.); }
fn unpackNormal(v: u32) -> vec3f { let e = vec2f(f32(v & 2047u), f32((v >> 11u) & 2047u))/1023. - 1.; var n = vec3f(e, 1. - abs(e.x) - abs(e.y)); let t = max(-n.z, 0.); n.x += select(t, -t, n.x >= 0.); n.y += select(t, -t, n.y >= 0.); return normalize(n); }
fn toWorld(t: u32, p: vec3f) -> vec3f { let q = vec4f(p, 1.); return q*things[t].fwd; }
fn toLocal(t: u32, p: vec3f) -> vec3f { let q = vec4f(p, 1.); return q*things[t].inv; }

fn layerOf(lamp: u32) -> u32 { return lamps[lamp].flags >> 1u; }
fn top3(c: vec3f) -> f32 { return max(c.x, max(c.y, c.z)); }
/** How much fog lies along a ray. It is thickest at the sea and thins out with height. */
fn density(p: vec3f) -> f32 {
  var k = F.zenith.w*exp(-max(p.z, -30.)/F.keyFrom.w);
  if (F.mist.w > 0.) { let q = (p - F.mist.xyz)/F.radii.xyz; k += F.mist.w*max(0., 1. - dot(q,q)); }
  return k;
}
fn thick(o: vec3f, d: vec3f, t: f32) -> f32 {
  let h = F.keyFrom.w; let x = max(d.z*t/h, -60.);
  let baseFog = F.zenith.w*exp(-max(o.z, -30.)/h)*t*select((1. - exp(-x))/x, 1. - x*.5, abs(x) < 1e-3);
  if (F.mist.w <= 0.) { return baseFog; }
  // Integrate the parabolic density inside the ellipsoid over the clipped chord.
  let a = (o - F.mist.xyz)/F.radii.xyz; let b = d/F.radii.xyz;
  let k = dot(b,b); let mid = -dot(a,b)/k; let q = a + b*mid; let peak = 1. - dot(q,q);
  if (peak <= 0.) { return baseFog; }
  let r = sqrt(peak/k); let lo = max(-mid, -r); let hi = min(t - mid, r);
  if (lo >= hi) { return baseFog; }
  return baseFog + F.mist.w*(hi - lo)*max(0., peak - k*(hi*hi + hi*lo + lo*lo)/3.);
}
/** The distance at which a ray has met that much fog. */
fn reach(o: vec3f, d: vec3f, q: f32, end: f32) -> f32 {
  if (F.mist.w > 0.) {
    var lo = 0.; var hi = end;
    for (var i = 0; i < 22; i++) {
      let m = (lo+hi)*.5;
      if (thick(o,d,m) < q) { lo = m; } else { hi = m; }
    }
    return (lo+hi)*.5;
  }
  let h = F.keyFrom.w; let k = F.zenith.w*exp(-max(o.z, -30.)/h); let y = q*d.z/(h*k);
  return select(-h/d.z*log(max(1. - y, 1e-9)), q/k*(1. + y*.5), abs(y) < 1e-3);
}
fn texel(tile: vec3f, xy: vec2i, wrap: vec2<bool>) -> vec4f {
  let size = vec2i(tile.xy);
  let q = select(clamp(xy, vec2i(0), size - 1), ((xy % size) + size) % size, wrap);
  let corner = u32(tile.z);   // atlas() in maps.ts packs it
  return textureLoad(images, q + vec2i(vec2u((corner >> 14u)*64u, corner & 16383u)), 0);
}
fn sampleMap(tile: vec3f, uv: vec2f, wrap: vec2<bool>) -> vec4f {
  let p = uv*tile.xy - .5; let q = vec2i(floor(p)); let f = fract(p);
  let a = mix(texel(tile,q,wrap), texel(tile,q+vec2i(1,0),wrap), f.x);
  let b = mix(texel(tile,q+vec2i(0,1),wrap), texel(tile,q+vec2i(1),wrap), f.x);
  return mix(a,b,f.y);
}
/** Where an image lies on a surface: this spot in metres right of and above the image's middle, and which ways its right and top point. */
struct Chart { at: vec2f, right: vec3f, up: vec3f }
/** A place on the image from 0 to 1, and -1 along each axis where it runs backwards. Past its edges it's mirrored, so it meets itself without a seam. */
fn fold(m: Material, at: vec2f) -> vec4f {
  let t = fract((vec2f(at.x,-at.y)/vec2f(m.paint.w,m.response.w) + .5)*.5)*2.; let back = t > vec2f(1);
  return vec4f(select(t, 2. - t, back), select(vec2f(1), vec2f(-1), back));
}
fn paperAt(tri: u32, paper: u32, b: vec2f) -> vec2f { let i = tri*3u; return verts[tris[i] + paper].p.xy*(1. - b.x - b.y) + verts[tris[i + 1u] + paper].p.xy*b.x + verts[tris[i + 2u] + paper].p.xy*b.y; }
fn openAt(t: u32, tri: u32, p: vec3f, b: vec2f) -> bool {
  let m = materials[things[t].material]; let paper = things[t].paper; var at = p.xz;
  if (paper > 0u) { at = paperAt(tri, paper, b); }
  return sampleMap(m.paint.xyz, fold(m, at).xy, vec2<bool>(false)).a < .5;
}
fn sky(d: vec3f) -> vec3f {
  if (F.panorama.x > 0.) {
    let uv = vec2f(fract(.5 + atan2(d.x,d.y + 1e-9)/(2.*PI) - F.panorama.w), acos(clamp(d.z,-1.,1.))/PI);
    return sampleMap(F.panorama.xyz, uv, vec2<bool>(true,false)).rgb;
  }
  let h = clamp(d.z, 0., 1.); var c = mix(F.horizon.rgb, F.zenith.rgb, pow(h, .6));
  if (F.horizon.w > 0. && d.z > .0) { let q = vec3f(d.xy/(d.z + .16), 3.); let big = fbm(q*.9, 3); let n = fbm(q*vec3f(1.5, 2.3, 1.) + big*1.3, 6); let k = 1. + F.horizon.w*(n*1.5 + big*.8)*smoothstep(.0, .22, d.z); c *= .22 + log(1. + exp((k - .22)*5.))/5.; }
  return max(c, vec3f(0));
}
// A surface is a base under a film of water. `glow` has every lit hole, and `soft` is the same light spread evenly, for rays too blurred to tell.
struct Surface { color: vec3f, rough: f32, n: vec3f, metal: f32, film: vec3f, filmRough: f32, glow: vec3f, coat: f32, soft: vec3f, f0: f32, grain: vec3f, aniso: f32, cavity: f32 }
const COVER = .020831;   // The average of the dots pattern below. scene.ts uses the same number. Change them together.
fn spread(t: u32, n: vec3f) -> vec3f { let m = things[t].material; return materials[m].glow.rgb*things[t].power*select(1., select(0., COVER, abs(dot(things[t].inv[1].xyz, n)) > .5), u32(materials[m].a.w) == DOTS); }
fn relief(p: vec3f, m: Material, far: f32) -> f32 { let q = p*m.c.z*m.d.xyz; return fbm(q, select(5, 3, far > 25.)) + .35*abs(fbm(q*3.1 + 5., 2)); }
fn swell(p: vec2f, t: f32) -> f32 { var h = .060*noise(vec3f(p*vec2f(.30, .42), 1.)) + .022*noise(vec3f(p*vec2f(.9, 1.5), 2.)); if (t < 250.) { h += .007*noise(vec3f(p*vec2f(2.3, 3.9), 3.)) + .0022*noise(vec3f(p*vec2f(6., 9.), 4.)); } return h; }
// `n0` is the smoothed normal and `face` the real one. Light goes by the real one, or a thin plate's dark edge would shine.
fn baseSurface(t: u32, world: vec3f, n0: vec3f, face: vec3f, dist: f32, marks: vec3f) -> Surface {
  let m = materials[things[t].material]; let kind = u32(m.a.w); let p = toLocal(t, world);
  var s = Surface(m.a.rgb, m.b.w, n0, m.c.x, n0, .1, vec3f(0), 0., spread(t, face), .04, vec3f(0), 0., 1.); s.glow = s.soft;
  if (kind == 0u || kind == GLOW) { return s; }
  if (kind == WATER) { let e = .012 + dist*.0006; s.n = normalize(vec3f(swell(world.xy - vec2f(e, 0.), dist) - swell(world.xy + vec2f(e, 0.), dist), swell(world.xy - vec2f(0., e), dist) - swell(world.xy + vec2f(0., e), dist), 2.*e)); s.film = s.n; s.f0 = .02; return s; }
  let wide = fbm(p*.55, 4); let fine = fbm(p*m.c.z*m.d.xyz*1.7 + 3., 4); s.color = mix(m.a.rgb, m.b.rgb, clamp(.5 + (marks.x - .5)*.8 + wide*.9 + fine*.8, 0., 1.));
  // Every stone has its own shade. Dirt and damp gather in hollows, and edges that get knocked are paler.
  s.color *= (.78 + .44*marks.x)*(1. - .55*marks.y)*(1. + .45*marks.z*(1. - marks.y));
  if (m.c.y > 0. && dist < 400.) { let e = max(.0015, dist*.0009); let h = relief(p, m, dist);
    let g = vec3f(relief(p + vec3f(e, 0., 0.), m, dist), relief(p + vec3f(0., e, 0.), m, dist), relief(p + vec3f(0., 0., e), m, dist)) - h; let w = g*mat3x3f(things[t].fwd[0].xyz, things[t].fwd[1].xyz, things[t].fwd[2].xyz);
    s.n = normalize(n0 - (w - n0*dot(w, n0))*(m.c.y*.02/e)); s.color *= clamp(1. + h*.5, .6, 1.5); }
  if (kind == METAL) { let rust = smoothstep(.05, .45, wide + fine*.5); s.color = mix(m.a.rgb, m.b.rgb, rust); s.rough = mix(m.b.w, .8, rust); s.metal = m.c.x*(1. - rust*.8); }
  // Water fills the small relief on flat ground and only softens it on a wall, where it runs off in streaks.
  if (m.c.w > 0.) { let flat = smoothstep(.55, .9, n0.z); let pool = smoothstep(-.35, .25, fbm(world*.55 + 4., 3)); let run = smoothstep(-.30, .30, fbm(world*vec3f(1.1, 1.1, .22) + 9., 3));
    s.coat = clamp(m.c.w*mix(run, 1.6*pool, flat), 0., 1.); s.film = normalize(mix(s.n, n0, mix(.25, .5 + .42*s.coat, flat))); s.filmRough = mix(.30, mix(.14, .07, flat), s.coat); s.f0 = mix(.04, .006, s.coat); s.color *= 1. - .45*s.coat*(1. - s.metal); }
  if (kind == DOTS && abs(dot(things[t].inv[1].xyz, face)) > .5) { s.glow = vec3f(0); let cell = .105; let q = p.xz/cell; let i = vec2i(floor(q)); let r = hash(vec3i(i, i32(things[t].seed))); let d = length(fract(q) - .5 - (vec2f(hash(vec3i(i, 3)), hash(vec3i(i, 4))) - .5)*.35)*cell; let size = mix(.007, .020, r*r);
    if (r > .30 && d < size) { s.glow = m.glow.rgb*things[t].power*mix(.15, 1., r*r*r); s.color = vec3f(0); s.metal = 0.; s.rough = .9; s.coat = 0.; } else if (d < .022) { s.color *= .35; } }
  return s;
}
struct Detail { gain: f32, slope: vec3f, roughness: f32 }
fn readDetail(tile: vec4f, p: vec3f, n: vec3f) -> Detail {
  let q = p/max(.001,tile.w);
  let axes = n*n; let w = axes*axes*axes;
  let weights = w/max(1e-6,w.x+w.y+w.z);
  var x = vec4f(0); var y = vec4f(0); var z = vec4f(0);
  // The scan's second coordinate runs down a wall. Its slope must turn with the projection.
  if (weights.x > .001) { x = weights.x*sampleMap(tile.xyz,fract(vec2f(q.y,-q.z)),vec2<bool>(true)); }
  if (weights.y > .001) { y = weights.y*sampleMap(tile.xyz,fract(vec2f(q.x,-q.z)),vec2<bool>(true)); }
  if (weights.z > .001) { z = weights.z*sampleMap(tile.xyz,fract(q.xy),vec2<bool>(true)); }
  let slope = vec3f(y.g + z.g, x.g + z.b, -x.b - y.b);
  return Detail(x.r + y.r + z.r, slope - n*dot(n,slope), x.a + y.a + z.a);
}
struct Swatch { base: vec4f, slope: vec3f, rough: f32, metal: f32 }
fn swatch(m: Material, c: Chart) -> Swatch {
  let f = fold(m, c.at); let base = sampleMap(m.paint.xyz, f.xy, vec2<bool>(false)); let r = sampleMap(m.response.xyz, f.xy, vec2<bool>(false));
  return Swatch(base, r.x*f.z*c.right + r.y*f.w*c.up, r.z, r.w);
}
fn blend(a: Swatch, b: Swatch, k: f32) -> Swatch { return Swatch(a.base + b.base*k, a.slope + b.slope*k, a.rough + b.rough*k, a.metal + b.metal*k); }
/** The image from the front, the side and above, mixed by which way the surface faces. */
fn wrapped(m: Material, p0: vec3f, n: vec3f, seed: u32) -> Swatch {
  // Each object starts on one of the image's mirrored copies, near its middle, so a small one never shows the fold.
  let roll = vec3f(vec3u(seed, seed >> 10u, seed >> 20u) & vec3u(1023u))/256.; let p = p0 + (floor(roll) + fract(roll)*.5 - .25)*m.paint.w;
  let sharp = pow(abs(n), vec3f(8)); let k = sharp/(sharp.x + sharp.y + sharp.z); var s: Swatch;
  if (k.x > .004) { s = blend(s, swatch(m, Chart(p.yz, vec3f(0,1,0), vec3f(0,0,1))), k.x); }
  if (k.y > .004) { s = blend(s, swatch(m, Chart(p.xz, vec3f(1,0,0), vec3f(0,0,1))), k.y); }
  if (k.z > .004) { s = blend(s, swatch(m, Chart(p.xy, vec3f(1,0,0), vec3f(0,1,0))), k.z); }
  return s;
}
fn surface(t: u32, world: vec3f, n0: vec3f, face: vec3f, dist: f32, marks: vec3f, chart: Chart) -> Surface {
  var s = baseSurface(t,world,n0,face,dist,marks);
  let m = materials[things[t].material];
  if (m.paint.x == 0. && m.d.w == 0. && m.normals.x == 0. && m.detail.x == 0. && m.decal.x == 0. && all(m.weather.yzw == vec3f(0))) { return s; }
  let p = toLocal(t,world); let n = vec4f(n0,0.)*things[t].inv; let charted = any(chart.right != vec3f(0));
  if (m.paint.x > 0. && (charted || m.mapping.z > 0. || abs(n.y) > .85)) {
    var k: Swatch;
    if (charted) { k = swatch(m,chart); }
    else if (m.mapping.z > 0.) { k = wrapped(m,p,n,scramble(things[t].seed)); }
    else { k = swatch(m,Chart(p.xz,vec3f(1,0,0),vec3f(0,0,1))); }
    let fade = 1. - smoothstep(8.,36.,dist/max(.001,m.paint.w));
    let bump = (vec4f(k.slope - n*dot(n,k.slope),0.)*things[t].fwd)*m.mapping.x*fade;
    s.color = k.base.rgb;
    s.rough = clamp(k.rough,.035,1.);
    s.metal = k.metal;
    if (m.mapping.y > 0.) {
      s.coat = k.base.a;
      s.film = normalize(s.n + bump);
      s.filmRough = s.rough;
      // Water on the front of clear glass bends what's behind it.
      if (m.glow.w > 1. && n.y < 0.) { s.n = s.film; }
    } else {
      s.n = normalize(s.n + bump);
      // Water lies flatter than what it covers, and collects in pools on level ground.
      if (m.c.w > 0.) {
        s.coat = clamp(m.c.w*mix(1.,1.6*smoothstep(-.35,.25,fbm(world*.55 + 4.,3)),smoothstep(.7,.95,n0.z)),0.,1.);
        s.filmRough = mix(.22,.06,s.coat); s.f0 = mix(.04,.006,s.coat); s.color *= 1. - .35*s.coat*(1. - s.metal);
      }
      s.film = normalize(n0 + bump*(1. - .85*s.coat));
      if (things[t].cutout == 0u) { s.cavity = k.base.a; }
    }
  }
  let seed = scramble(things[t].seed);
  let offset = vec3f(vec3u(seed,seed >> 10u,seed >> 20u) & vec3u(1023u))/1024.;
  let raised = u32(m.a.w) != STONE || m.c.y > 0.;
  if (m.detail.x > 0. && dist < 60.*m.detail.w) {
    let d = readDetail(m.detail,p + offset*m.detail.w,n);
    let near = dist/m.detail.w;
    let fade = 1. - smoothstep(12.,60.,near);
    let bump = (vec4f(d.slope,0.)*things[t].fwd)*(1. - smoothstep(3.,22.,near));
    s.color *= mix(1.,d.gain,fade);
    s.rough = clamp(s.rough + d.roughness*fade,.04,1.);
    if (raised) {
      s.n = normalize(s.n + bump);
      s.film = normalize(s.film + bump*(1. - .85*s.coat));
    }
  }
  let axis = select(vec3f(1,0,0), vec3f(0,1,0), abs(n.x) > .8);
  let u = vec4f(axis,0.)*things[t].fwd;
  let tangent = normalize(u - n0*dot(u,n0)); let bitangent = cross(n0,tangent);
  if (m.normals.x > 0.) {
    let plane = select(select(vec3f(0,0,sign(n.z)), vec3f(0,sign(n.y),0), abs(n.y) > abs(n.z)), vec3f(sign(n.x),0,0), abs(n.x) > .8);
    let uv = vec2f(dot(p,axis),dot(p,cross(plane,axis)))/max(.001,m.decal.w);
    let normal = 2.*sampleMap(m.normals.xyz,fract(uv),vec2<bool>(true)).xyz - 1.;
    let fade = 1. - smoothstep(.3,1.,dist*.001/max(.001,m.decal.w));
    let change = (normal.x*tangent + normal.y*bitangent)*fade*m.normals.w/max(.1,normal.z);
    s.n = normalize(s.n + change); s.film = normalize(s.film + change*(1. - .85*s.coat));
  }
  if (any(m.weather.yzw > vec3f(0))) {
    let trail = fbm(world*vec3f(6.,6.,.56),3);
    let tide = world.z - m.weather.x + .09*trail;
    let edge = clamp(marks.z*(1. - marks.y)*m.weather.z,0.,1.);
    var salt = clamp(m.weather.y*(exp(-abs(tide)*9.) + .48*marks.y + .55*max(0.,trail))*(1. - edge),0.,1.);
    if (m.crust.x > 0. && dist < 35.*m.crust.w) {
      let deposits = readDetail(m.crust,p + offset*m.crust.w,n);
      let amount = 1. - smoothstep(8.,35.,dist/m.crust.w);
      salt *= mix(1.,smoothstep(.65,2.15,deposits.gain),amount);
      if (raised) { s.n = normalize(s.n + (vec4f(deposits.slope,0.)*things[t].fwd)*salt*amount); }
    }
    let pits = smoothstep(.67,.91,noise(p*124.))*(1. - smoothstep(3.,13.,dist));
    let scratches = smoothstep(.72,.91,noise(p*vec3f(6.,120.,260.)))*m.weather.w*(1. - smoothstep(2.,9.,dist));
    s.rough = clamp(mix(s.rough,.82,salt) - .28*edge + .36*scratches + .15*pits,.055,1.);
    s.color = mix(s.color,vec3f(.51,.48,.40),salt*.68)*(1. + .32*scratches - .35*pits);
    s.metal *= 1. - salt;
    s.coat = clamp(s.coat + m.c.w*(1. - smoothstep(-.08,.16,tide))*.55,0.,1.);
    s.filmRough = clamp(s.filmRough + .12*salt - .055*edge,.035,.6);
  }
  if (m.decal.x > 0. && n.y < -.85) {
    let uv = (p.xz - m.rect.xy)*vec2f(1.,-1.)/m.rect.zw + .5;
    if (all(uv >= vec2f(0)) && all(uv <= vec2f(1))) {
      let ink = sampleMap(m.decal.xyz,uv,vec2<bool>(false));
      s.color = mix(s.color,ink.rgb,ink.a); s.rough = mix(s.rough,.39,ink.a); s.metal *= 1. - ink.a;
    }
  }
  s.grain = vec4f(select(vec3f(1,0,0),chart.right,charted),0.)*things[t].fwd; s.aniso = clamp(m.d.w,-.95,.95);
  return s;
}
