// The cinematic renderer. It follows light as it bounces between surfaces and through fog, and nothing in it limits brightness.
// Lamps are found in two ways: by aiming at them, and by bouncing into them. Each way is weighted by how likely it was to find
// that lamp (multiple importance sampling), so a lamp is never counted twice and both soft light and sharp reflections come out clean.

// ---------- random numbers that fill in the gaps left by earlier samples (Sobol points, Owen scrambled) ----------
// They depend only on the pixel and the sample, so two pictures of the same place have the same noise.
var<private> pixel: u32; var<private> turn: u32;
fn owen(v: u32, s: u32) -> u32 { var x = reverseBits(v) + s; x ^= x*0x6c50b47cu; x ^= x*0xb82f1e52u; x ^= x*0xc7afe638u; x ^= x*0x8d22f6e6u; return reverseBits(x); }
fn dice2() -> vec2f {
  turn++; let s = scramble(pixel + turn*0x9e3779b9u); let i = reverseBits(owen(F.n, s) & 0xffffu); var y = i;
  y ^= y << 16u; y ^= (y & 0x00ff00ffu) << 8u; y ^= (y & 0x0f0f0f0fu) << 4u; y ^= (y & 0x33333333u) << 2u; y ^= (y & 0x55555555u) << 1u;
  return vec2f(f32(owen(i, scramble(s + 1u)) >> 8u), f32(owen(y, scramble(s + 2u)) >> 8u))/16777216.;
}
fn dice() -> f32 { return dice2().x; }

// ---------- surfaces: a film of water over a mirror-like part over a matte part ----------
fn basis(n: vec3f) -> mat3x3f { let s = select(-1., 1., n.z >= 0.); let a = -1./(s + n.z); let b = n.x*n.y*a; return mat3x3f(vec3f(1. + s*n.x*n.x*a, s*b, -s*n.x), vec3f(b, s + n.y*n.y*a, -n.y), n); }
fn fresnel(f0: vec3f, c: f32) -> vec3f { return f0 + (1. - f0)*pow(1. - clamp(c, 0., 1.), 5.); }
fn base0(s: Surface) -> vec3f { return mix(vec3f(s.f0), s.color, s.metal); }
fn alpha(rough: f32) -> f32 { return max(rough*rough, .0008); }
/** A rough mirror's brightness × cosine, and the chance that `mirror` picks this direction. Third: the angle to its tiny facet. */
fn ggx(n: vec3f, v: vec3f, l: vec3f, a: f32) -> vec3f {
  let nl = dot(n, l); let nv = max(dot(n, v), 1e-4); if (nl <= 0.) { return vec3f(0); }
  // The cross product keeps its precision for near-perfect mirrors, where 1 - cos² doesn't.
  let h = normalize(v + l); let c = cross(n, h); let nh = dot(n, h); let q = dot(c, c) + nh*nh*a*a; let d = a*a/(PI*q*q);
  let gv = sqrt(a*a + (1. - a*a)*nv*nv); let gl = sqrt(a*a + (1. - a*a)*nl*nl); return vec3f(d*.5*nl/(nl*gv + nv*gl), d*.5/(nv + gv), dot(v, h));
}
/** A direction off a rough mirror, using only the facets that can be seen from `v` (Dupuy and Benyoub 2023). */
fn mirror(n: vec3f, v: vec3f, a: f32, u: vec2f) -> vec3f {
  let m = basis(n); let w = v*m; let s = normalize(vec3f(w.xy*a, max(w.z, 1e-4))); let f = 2.*PI*u.x; let z = (1. - u.y)*(1. + s.z) - s.z; let r = sqrt(max(0., 1. - z*z));
  let h = vec3f(r*cos(f), r*sin(f), z) + s; return reflect(-v, normalize(m*vec3f(h.xy*a, max(h.z, 1e-6))));
}
// Stretch the same visible-normal distribution for both the light evaluation and the sampled reflection.
fn brushedFrame(s: Surface) -> mat3x3f {
  let x = s.grain - dot(s.grain,s.n)*s.n;
  if (dot(x,x) < 1e-6) { return basis(s.n); }
  let u = normalize(x);
  return mat3x3f(u,cross(s.n,u),s.n);
}
fn stretchGGX(s: Surface) -> vec3f {
  let ratio = exp2(2.*s.aniso);
  return vec3f(max(vec2f(.0008), alpha(s.rough)*vec2f(ratio,1./ratio)),1.);
}
fn baseGGX(s: Surface, v: vec3f, l: vec3f) -> vec3f {
  if (s.aniso == 0.) { return ggx(s.n,v,l,alpha(s.rough)); }
  let m = brushedFrame(s); let a = stretchGGX(s); let eye = v*m; let outDir = l*m;
  if (outDir.z <= 0.) { return vec3f(0); }
  let h = normalize(eye + outDir); let q = dot(h/a,h/a);
  let d = 1./(PI*a.x*a.y*q*q);
  let gv = length(a*eye); let gl = length(a*outDir); let nv = max(eye.z,1e-4);
  return vec3f(.5*d*outDir.z/(outDir.z*gv + nv*gl), .5*d/(nv + gv), dot(eye,h));
}
fn baseMirror(s: Surface, v: vec3f, u: vec2f) -> vec3f {
  if (s.aniso == 0.) { return mirror(s.n,v,alpha(s.rough),u); }
  let m = brushedFrame(s); let a = stretchGGX(s); let eye = normalize((v*m)*a);
  let phi = 2.*PI*u.x; let z = (1. - u.y)*(1. + eye.z) - eye.z;
  let r = sqrt(max(0.,1. - z*z));
  let h = eye + vec3f(r*cos(phi),r*sin(phi),z);
  return reflect(-v,normalize(m*(a*vec3f(h.xy,max(1e-6,h.z)))));
}
/** How often to follow the film, the mirror-like part and the matte part. */
fn odds(s: Surface, v: vec3f) -> vec3f {
  let film = s.coat*fresnel(vec3f(.02), dot(s.film, v)).x; let shine = top3(fresnel(base0(s), dot(s.n, v)));
  let w = max(vec3f(film, (1. - film)*shine, (1. - film)*(1. - shine)*top3(s.color)*(1. - s.metal)), vec3f(select(0., .04, s.coat > 0.), .02, select(.02, 0., s.metal > .99))); return w/(w.x + w.y + w.z);
}
/** Light turned from `l` towards `v`, × cosine. The fourth number is the chance that `bounce` picks `l`. */
fn turned(s: Surface, v: vec3f, l: vec3f, o: vec3f) -> vec4f {
  var f = vec3f(0); var through = 1.;
  if (s.coat > 0.) { f = ggx(s.film, v, l, alpha(s.filmRough)); through = (1. - s.coat*fresnel(vec3f(.02), dot(s.film, v)).x)*(1. - s.coat*fresnel(vec3f(.02), dot(s.film, l)).x); }
  let b = baseGGX(s, v, l); let nl = max(dot(s.n, l), 0.); let f0 = base0(s); let k = top3(f0);
  let matte = s.color*(1. - s.metal)*nl/PI*(1. - fresnel(vec3f(k), nl).x)*(1. - fresnel(vec3f(k), dot(s.n, v)).x);
  return vec4f(vec3f(s.coat*fresnel(vec3f(.02), f.z).x*f.x) + through*(fresnel(f0, b.z)*b.x + matte), dot(o, vec3f(f.y, b.y, nl/PI)));
}

// ---------- lamps: glowing balls, and objects that glow ----------
/** A guess at how much a lamp matters from here. It must be above 0 for every lamp, or its light goes missing. */
fn pull(i: u32, p: vec3f, n: vec3f) -> f32 { let to = lamps[i].at - p; let r = lamps[i].r; let d2 = dot(to, to); let d = sqrt(d2) + 1e-6; let side = select(clamp(dot(n, to)/d + r/d + .05, .03, 1.), 1., dot(n, n) < .5); return top3(lamps[i].color)/max(d2, r*r + .01)*side; }
struct Aim { dir: vec3f, dist: f32, light: vec3f, chance: f32 }
fn aim(i: u32, p: vec3f, u: vec2f, which: f32) -> Aim {
  let l = lamps[i];
  if (l.count == 0u) {
    let to = l.at - p; let d2 = dot(to, to); let r2 = l.r*l.r; if (d2 <= r2*1.0001) { return Aim(vec3f(0, 0, 1), 0., vec3f(0), 0.); }
    let s2 = r2/d2; let k = s2/(1. + sqrt(1. - s2)); let c = u.x*k; let sin2 = c*(2. - c); let f = 2.*PI*u.y; let d = sqrt(d2);
    return Aim(basis(to/d)*vec3f(sqrt(sin2)*cos(f), sqrt(sin2)*sin(f), 1. - c), d*(1. - c) - sqrt(max(r2 - d2*sin2, 0.)), l.color/(PI*r2), 1./(2.*PI*k));
  }
  var lo = l.first; var hi = l.first + l.count - 1u; while (lo < hi) { let mid = (lo + hi)/2u; if (emitters[mid].edge < which) { lo = mid + 1u; } else { hi = mid; } }
  let t = emitters[lo].tri*3u; let a = toWorld(l.thing, verts[tris[t]].p); let b = toWorld(l.thing, verts[tris[t + 1u]].p); let c = toWorld(l.thing, verts[tris[t + 2u]].p);
  let q = sqrt(u.x); let to = a*(1. - q) + b*(q*(1. - u.y)) + c*(q*u.y) - p; let n = normalize(cross(b - a, c - a)); let d2 = dot(to, to); let d = sqrt(d2); let e = spread(l.thing, n);
  return Aim(to/d, d, e, top3(e)/l.total*d2/max(abs(dot(n, to/d)), 1e-4));
}
fn ball(ro: vec3f, rd: vec3f, c: vec3f, r: f32) -> f32 { let o = ro - c; let b = dot(o, rd); let e = o - b*rd; let q = r*r - dot(e, e); if (q < 0.) { return 1e9; } let t = -b - sqrt(q); return select(1e9, t, t > 0.); }
/** Skips most shadow rays that would hardly show, and counts the rest for more, so the average stays right. */
fn worth(c: vec3f) -> f32 { let p = min(1., top3(c)*F.exposure/.003); return select(0., 1./p, dice() < p); }

// ---------- fog ----------
const CLEAR = .985;   // How much light fog passes on each time it turns it.
const LEAN = .82;     // How far it keeps going the same way.
fn phase(c: f32) -> f32 { return (1. - LEAN*LEAN)/(4.*PI*pow(1. + LEAN*LEAN - 2.*LEAN*c, 1.5)); }
fn scatter(d: vec3f) -> vec3f { let u = dice2(); let q = (1. - LEAN*LEAN)/(1. - LEAN + 2.*LEAN*u.x); let c = (1. + LEAN*LEAN - q*q)/(2.*LEAN); let s = sqrt(max(0., 1. - c*c)); let f = 2.*PI*u.y; return basis(d)*vec3f(s*cos(f), s*sin(f), c); }
/** Lamp light that the fog along this stretch turns towards us. Solid things cut shafts into it. */
fn haze(ro: vec3f, rd: vec3f, stop: f32, th: vec3f) {
  var sum = 0.; var one = NONE; var won = 0.; var near = 0.; var mid = 0.; var a0 = 0.; var a1 = 0.; var u = dice();
  for (var i = 0u; i < F.lamps; i++) {
    let q = dot(lamps[i].at - ro, rd); let d = max(length(ro + rd*q - lamps[i].at), max(lamps[i].r*.5, .02)); let x = atan(-q/d); let y = atan((stop - q)/d); let w = (top3(lamps[i].color) + 1e-7)*(y - x)/d*exp(-thick(ro, rd, clamp(q, 0., stop))) + 1e-12; sum += w; let k = w/sum;
    if (u < k) { one = i; won = w; near = d; mid = q; a0 = x; a1 = y; u /= k; } else { u = (u - k)/(1. - k); }
  }
  if (one == NONE) { return; }
  let t = clamp(mid + near*tan(mix(a0, a1, dice())), 0., stop); let p = ro + rd*t; let a = aim(one, p, dice2(), dice()); if (a.chance <= 0.) { return; }
  let off = t - mid; let c = th*a.light/a.chance*density(p)*exp(-thick(ro, rd, t) - thick(p, a.dir, a.dist))*phase(dot(a.dir, rd))*(a1 - a0)*(near*near + off*off)/near*(sum/won);
  let k = worth(c); if (k > 0.) { if (clear(p, a.dir, a.dist*.9998)) { add(layerOf(one), c*k); } }
}

fn aperture(u: vec2f) -> vec2f {
  let sides = floor(F.lens.z);
  if (sides < 3.) { return sqrt(u.x)*vec2f(cos(2.*PI*u.y),sin(2.*PI*u.y)); }
  let sector = sides*u.y; let a = 2.*PI*floor(sector)/sides; let b = a + 2.*PI/sides;
  return sqrt(u.x)*mix(vec2f(cos(a),sin(a)),vec2f(cos(b),sin(b)),fract(sector));
}
fn dielectric(c: f32, eta: f32) -> f32 {
  let q = 1. - eta*eta*(1. - c*c);
  if (q <= 0.) { return 1.; }
  let z = sqrt(q);
  let a = (eta*c - z)/(eta*c + z); let b = (c - eta*z)/(c + eta*z);
  return .5*(a*a + b*b);
}
@compute @workgroup_size(8, 8) fn cinematic(@builtin(global_invocation_id) id: vec3u) {
  let px = vec2u(id.x, id.y + F.row); if (px.x >= F.size.x || px.y >= F.size.y) { return; } let at = px.y*F.size.x + px.x;
  pixel = scramble(px.x + px.y*65536u); turn = 0u; let j = dice2(); let k = dice2();
  var ro = F.eye.xyz; var rd = ray(px, vec2f(j.x + k.x, j.y + k.y)*.8 - .3); var th = vec3f(1); var far = 0.;
  if (F.lens.y > 0. && F.lens.x > 0.) {
    let targetPoint = ro + rd*(F.lens.x/dot(rd,F.fwd.xyz));
    let lensOffset = F.lens.y*aperture(dice2());
    ro += F.right.xyz*lensOffset.x + F.up.xyz*lensOffset.y;
    rd = normalize(targetPoint - ro);
  }
  // Where the last turn happened and how likely its direction was: below 0 straight from the camera, 0 from fog, whose lamps `haze` has already counted.
  var chance = -1.; var last = ro; var lastN = vec3f(0); var pulls = 1.;
  // After a blurred bounce, later mirrors are blurred a little as well. Without this, rare paths leave single bright pixels.
  // `cone` is how wide the ray has spread. Once it covers several holes of a lamp, it sees their average.
  var blur = 0.; var cone = 0.;
  var inside = NONE; var volumeSteps = 0;
  for (var b = 0; b < 14 + volumeSteps; b++) {
    let h = shoot(ro, rd, 6000., false); var end = h.t; var bulb = NONE;
    for (var i = 0u; i < F.lamps; i++) { if ((lamps[i].flags & 1u) > 0u || lamps[i].count > 0u) { continue; } let t = ball(ro, rd, lamps[i].at, lamps[i].r); if (t < end) { end = t; bulb = i; } }
    // What the camera sees first, whatever the fog does. At the edge of a lamp or the sky these stay 0.
    var q: Point;
    if (b == 0) { let size = F.size.x*F.size.y; var color = vec3f(0); var n = vec3f(0); var lit = vec3f(0); if (bulb != NONE) { lit = lamps[bulb].color/(PI*lamps[bulb].r*lamps[bulb].r); } else if (h.thing != NONE) { q = look(ro, rd, h, h.t); color = q.s.color; n = q.s.n; lit = q.s.glow; } into(at + F.layers*size, vec4f(color, dot(lit, vec3f(.2126, .7152, .0722)))); into(at + (F.layers + 1u)*size, vec4f(n, log2(min(end, 6000.) + .1))); }
    if (inside != NONE) {
      let medium = materials[things[inside].material].medium;
      let freePath = -log(max(1e-7,1. - dice()))/max(1e-8,medium.w);
      th *= exp(-medium.rgb*select(end,min(end,freePath),medium.w > 0.));
      if (medium.w > 0. && freePath < end) {
        ro += rd*freePath; far += freePath;
        let u = dice2(); let z = 2.*u.x - 1.; let r = sqrt(max(0.,1. - z*z));
        rd = vec3f(r*cos(2.*PI*u.y),r*sin(2.*PI*u.y),z);
        chance = -1.; cone = 1.; volumeSteps = min(volumeSteps + 1,48);
        if (b > 5) { let live = clamp(top3(th),.05,.96); if (dice() > live) { break; } th /= live; }
        continue;
      }
    } else if (F.zenith.w > 0. || F.mist.w > 0.) {
      if (F.lamps > 0u) { haze(ro, rd, end, th); }
      let deep = -log(1. - dice());
      if (deep < thick(ro, rd, end)) {
        ro += rd*reach(ro, rd, deep, end); rd = scatter(rd); th *= CLEAR; chance = 0.; blur = max(blur, .5); cone = 1.; far += 1.;
        if (b > 3) { let live = clamp(top3(th), .05, .95); if (dice() > live) { break; } th /= live; } continue;
      }
    }
    if (bulb != NONE) {
      let l = lamps[bulb]; let to = l.at - last; let s2 = min(l.r*l.r/dot(to, to), 1.); var w = 1.;
      if (chance >= 0.) { let g = pull(bulb, last, lastN)/pulls*(1. + sqrt(1. - s2))/(2.*PI*s2); w = select(chance/(chance + g), 0., chance == 0. || F.proof == 1.); if (F.proof == 2. && chance > 0.) { w = 1.; } }
      add(l.flags >> 1u, th*w*l.color/(PI*l.r*l.r)); break;
    }
    if (h.thing == NONE) { add(0u, th*sky(rd)); break; }
    far += h.t; if (b > 0) { q = look(ro, rd, h, max(far*select(1., 8., blur > .3), select(0., 500., blur >= .5))); } var s = q.s; let v = -rd;
    if (top3(s.soft) > 0.) {
      let lamp = things[h.thing].lamp; var w = 1.;
      if (chance >= 0. && lamp > 0u) { let to = q.p - last; let g = pull(lamp - 1u, last, lastN)/pulls*top3(s.soft)/lamps[lamp - 1u].total*dot(to, to)/max(abs(dot(q.face, rd)), 1e-4); w = select(chance/(chance + g), 0., chance == 0. || F.proof == 1.); if (F.proof == 2. && chance > 0.) { w = 1.; } }
      add(select(0u, layerOf(max(lamp, 1u) - 1u), lamp > 0u), th*w*select(s.glow, s.soft, cone*h.t > .05));
    }
    if (q.kind == GLOW) { break; }
    let ior = materials[things[h.thing].material].glow.w;
    if (ior > 1.) {
      let exiting = inside == h.thing; let eta = select(1./ior,ior,exiting);
      var normal = s.n;
      var transmitted = refract(rd,normal,eta);
      if (dot(reflect(rd,normal),q.face) <= 0. || dot(transmitted,q.face) > 0.) {
        normal = q.face; transmitted = refract(rd,normal,eta);
      }
      let f = dielectric(clamp(dot(v,normal),0.,1.),eta);
      if (dot(transmitted,transmitted) < .5 || dice() < f) {
        rd = reflect(rd,normal); ro = q.p + .00015*q.face;
      } else {
        rd = normalize(transmitted); ro = q.p - .00015*q.face;
        inside = select(h.thing,NONE,exiting);
        th *= eta*eta;
      }
      // A perfect interface has no competing lamp sample, even after a diffuse bounce.
      chance = -1.; continue;
    }
    s.rough = max(s.rough, blur); s.filmRough = max(s.filmRough, blur);
    let start = q.p + q.face*(.0004 + far*3e-5); let o = odds(s, v);

    // Aim at one lamp.
    pulls = 0.; var one = NONE; var won = 0.; var u = dice();
    for (var i = 0u; i < F.lamps; i++) { let w = pull(i, q.p, s.n); pulls += w; let k = w/pulls; if (u < k) { one = i; won = w; u /= k; } else { u = (u - k)/(1. - k); } }
    if (one != NONE && F.proof != 2.) {
      let a = aim(one, start, dice2(), dice());
      if (a.chance > 0. && dot(a.dir, q.face) > 0.) {
        let f = turned(s, v, a.dir, o); let g = a.chance*won/pulls; let l = th*f.rgb*a.light*exp(-thick(start, a.dir, a.dist))/select(g + f.a, g, F.proof == 1. || (lamps[one].flags & 1u) > 0u);
        let k = worth(l); if (k > 0.) { if (clear(start, a.dir, a.dist*.9998 - .0005)) { add(layerOf(one), l*k); } }
      }
    }

    // Bounce.
    let r = dice(); let d = dice2(); var soft = .5;
    if (r < o.x) { rd = mirror(s.film, v, alpha(s.filmRough), d); soft = s.filmRough; } else if (r < o.x + o.y) { rd = baseMirror(s, v, d); soft = s.rough; } else { let z = 2.*PI*d.y; let m = sqrt(d.x); rd = basis(s.n)*vec3f(m*cos(z), m*sin(z), sqrt(max(0., 1. - d.x))); }
    // Seen from low down, a ripple would send light under the surface. Real water bounces it up again.
    if (q.kind == WATER && rd.z <= 0.) { rd = normalize(vec3f(rd.xy, .0005 - rd.z)); }
    if (dot(rd, q.face) <= 0.) { break; } let f = turned(s, v, rd, o); if (f.a <= 0.) { break; }
    th *= f.rgb/f.a; chance = f.a; last = q.p; lastN = s.n; ro = start; blur = max(blur, soft*.7); cone = max(cone, select(soft*soft, 1., r >= o.x + o.y));
    if (b > 1) { let live = clamp(top3(th)*2., .05, 1.); if (dice() > live) { break; } th /= live; }
  }
  keep(at);
}
