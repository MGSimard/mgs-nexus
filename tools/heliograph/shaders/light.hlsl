// The cinematic renderer. It follows light as it bounces between surfaces and through fog, and nothing in it limits brightness.
// Lamps are found in two ways: by aiming at them, and by bouncing into them. Each way is weighted by how likely it was to find
// that lamp (multiple importance sampling), so a lamp is never counted twice and both soft light and sharp reflections come out clean.

// ---------- random numbers that fill in the gaps left by earlier samples (Sobol points, Owen scrambled) ----------
// They depend only on the pixel and the sample, so two pictures of the same place have the same noise.
static uint pixel, turn;
uint owen(uint v, uint s) { uint x = reversebits(v) + s; x ^= x*0x6c50b47cu; x ^= x*0xb82f1e52u; x ^= x*0xc7afe638u; x ^= x*0x8d22f6e6u; return reversebits(x); }
float2 dice2() {
    turn++; uint s = scramble(pixel + turn*0x9e3779b9u), i = reversebits(owen(P.n, s) & 0xffffu), y = i;
    y ^= y << 16; y ^= (y & 0x00ff00ffu) << 8; y ^= (y & 0x0f0f0f0fu) << 4; y ^= (y & 0x33333333u) << 2; y ^= (y & 0x55555555u) << 1;
    return float2(owen(i, scramble(s + 1)) >> 8, owen(y, scramble(s + 2)) >> 8)/16777216.;
}
float dice() { return dice2().x; }

// ---------- surfaces: a film of water over a mirror-like part over a matte part ----------
float3 fresnel(float3 f0, float c) { return f0 + (1. - f0)*pow(1. - saturate(c), 5.); }
float3 base0(Surface s) { return lerp(s.f0.xxx, s.color, s.metal); }
float alpha(float rough) { return max(rough*rough, .0008); }
/** A rough mirror's brightness x cosine, and the chance that `mirror` picks this direction. Third: the angle to its tiny facet. */
float3 ggx(float3 n, float3 v, float3 l, float a) {
    float nl = dot(n, l), nv = max(dot(n, v), 1e-4); if (nl <= 0.) return 0.;
    // The cross product keeps its precision for near-perfect mirrors, where 1 - cos^2 doesn't.
    float3 h = normalize(v + l), c = cross(n, h); float nh = dot(n, h), q = dot(c, c) + nh*nh*a*a, d = a*a/(PI*q*q);
    float gv = sqrt(a*a + (1. - a*a)*nv*nv), gl = sqrt(a*a + (1. - a*a)*nl*nl); return float3(d*.5*nl/(nl*gv + nv*gl), d*.5/(nv + gv), dot(v, h));
}
/** A direction off a rough mirror, using only the facets that can be seen from `v` (Dupuy and Benyoub 2023). */
float3 mirror(float3 n, float3 v, float a, float2 u) {
    float3x3 m = basis(n); float3 w = mul(m, v), s = normalize(float3(w.xy*a, max(w.z, 1e-4))); float f = 2.*PI*u.x, z = (1. - u.y)*(1. + s.z) - s.z, r = sqrt(max(0., 1. - z*z));
    float3 h = float3(r*cos(f), r*sin(f), z) + s; return reflect(-v, normalize(mul(float3(h.xy*a, max(h.z, 1e-6)), m)));
}
// Stretch the same visible-normal distribution for both the light evaluation and the sampled reflection.
float3x3 brushedFrame(Surface s) {
    float3 x = s.grain - dot(s.grain, s.n)*s.n; if (dot(x, x) < 1e-6) return basis(s.n);
    float3 u = normalize(x); return float3x3(u, cross(s.n, u), s.n);
}
float3 stretchGGX(Surface s) { float ratio = exp2(2.*s.aniso); return float3(max(.0008, alpha(s.rough)*float2(ratio, 1./ratio)), 1.); }
float3 baseGGX(Surface s, float3 v, float3 l) {
    if (s.aniso == 0.) return ggx(s.n, v, l, alpha(s.rough));
    float3x3 m = brushedFrame(s); float3 a = stretchGGX(s), eye = mul(m, v), outDir = mul(m, l); if (outDir.z <= 0.) return 0.;
    float3 h = normalize(eye + outDir); float q = dot(h/a, h/a), d = 1./(PI*a.x*a.y*q*q), gv = length(a*eye), gl = length(a*outDir), nv = max(eye.z, 1e-4);
    return float3(.5*d*outDir.z/(outDir.z*gv + nv*gl), .5*d/(nv + gv), dot(eye, h));
}
float3 baseMirror(Surface s, float3 v, float2 u) {
    if (s.aniso == 0.) return mirror(s.n, v, alpha(s.rough), u);
    float3x3 m = brushedFrame(s); float3 a = stretchGGX(s), eye = normalize(mul(m, v)*a);
    float phi = 2.*PI*u.x, z = (1. - u.y)*(1. + eye.z) - eye.z, r = sqrt(max(0., 1. - z*z)); float3 h = eye + float3(r*cos(phi), r*sin(phi), z);
    return reflect(-v, normalize(mul(a*float3(h.xy, max(1e-6, h.z)), m)));
}
/** How often to follow the film, the mirror-like part and the matte part. */
float3 odds(Surface s, float3 v) {
    float film = s.coat*fresnel(.02, dot(s.film, v)).x, shine = top3(fresnel(base0(s), dot(s.n, v)));
    float3 w = max(float3(film, (1. - film)*shine, (1. - film)*(1. - shine)*top3(s.color)*(1. - s.metal)), float3(s.coat > 0. ? .04 : 0., .02, s.metal > .99 ? 0. : .02)); return w/(w.x + w.y + w.z);
}
/** Light turned from `l` towards `v`, x cosine. The fourth number is the chance that `bounce` picks `l`. */
float4 turned(Surface s, float3 v, float3 l, float3 o) {
    float3 f = 0.; float through = 1.;
    if (s.coat > 0.) { f = ggx(s.film, v, l, alpha(s.filmRough)); through = (1. - s.coat*fresnel(.02, dot(s.film, v)).x)*(1. - s.coat*fresnel(.02, dot(s.film, l)).x); }
    float3 b = baseGGX(s, v, l), f0 = base0(s); float nl = max(dot(s.n, l), 0.), k = top3(f0);
    float3 matte = s.color*(1. - s.metal)*nl/PI*(1. - fresnel(k, nl).x)*(1. - fresnel(k, dot(s.n, v)).x);
    return float4(s.coat*fresnel(.02, f.z).x*f.x + through*(fresnel(f0, b.z)*b.x + matte), dot(o, float3(f.y, b.y, nl/PI)));
}

// ---------- lamps: glowing balls, and objects that glow ----------
/** A guess at how much a lamp matters from here. It must be above 0 for every lamp, or its light goes missing. */
float pull(uint i, float3 p, float3 n) {
    float3 to = lamps[i].at - p; float r = lamps[i].r, d2 = dot(to, to), d = sqrt(d2) + 1e-6, side = dot(n, n) < .5 ? 1. : clamp(dot(n, to)/d + r/d + .05, .03, 1.);
    return top3(lamps[i].color)/max(d2, r*r + .01)*side;
}
struct Aim { float3 dir; float dist; float3 light; float chance; };
Aim aimAt(float3 dir, float dist, float3 light, float chance) { Aim a; a.dir = dir; a.dist = dist; a.light = light; a.chance = chance; return a; }
Aim aim(uint i, float3 p, float2 u, float which) {
    Lamp l = lamps[i];
    if (l.count == 0) {
        float3 to = l.at - p; float d2 = dot(to, to), r2 = l.r*l.r; if (d2 <= r2*1.0001) return aimAt(float3(0, 0, 1), 0., 0., 0.);
        float s2 = r2/d2, k = s2/(1. + sqrt(1. - s2)), c = u.x*k, sin2 = c*(2. - c), f = 2.*PI*u.y, d = sqrt(d2);
        return aimAt(mul(float3(sqrt(sin2)*cos(f), sqrt(sin2)*sin(f), 1. - c), basis(to/d)), d*(1. - c) - sqrt(max(r2 - d2*sin2, 0.)), l.color/(PI*r2), 1./(2.*PI*k));
    }
    uint lo = l.first, hi = l.first + l.count - 1; [loop] while (lo < hi) { uint mid = (lo + hi)/2; if (emitters[mid].edge < which) lo = mid + 1; else hi = mid; }
    uint3 t = cornersOf(emitters[lo].tri); float3 a = toWorld(l.thing, corners[t.x].p), b = toWorld(l.thing, corners[t.y].p), c = toWorld(l.thing, corners[t.z].p);
    float q = sqrt(u.x); float3 to = a*(1. - q) + b*(q*(1. - u.y)) + c*(q*u.y) - p, n = normalize(cross(b - a, c - a)); float d2 = dot(to, to), d = sqrt(d2); float3 e = spread(l.thing, n);
    return aimAt(to/d, d, e, top3(e)/l.total*d2/max(abs(dot(n, to/d)), 1e-4));
}
float ball(float3 ro, float3 rd, float3 c, float r) { float3 o = ro - c; float b = dot(o, rd); float3 e = o - b*rd; float q = r*r - dot(e, e); if (q < 0.) return 1e9; float t = -b - sqrt(q); return t > 0. ? t : 1e9; }
/** Skips most shadow rays that would hardly show, and counts the rest for more, so the average stays right. */
float worth(float3 c) { float p = min(1., top3(c)*F.keyColor.w/.003); return dice() < p ? 1./p : 0.; }

// ---------- fog ----------
static const float CLEAR = .985;   // How much light fog passes on each time it turns it.
static const float LEAN = .82;     // How far it keeps going the same way.
float phase(float c) { return (1. - LEAN*LEAN)/(4.*PI*pow(1. + LEAN*LEAN - 2.*LEAN*c, 1.5)); }
float3 scatter(float3 d) { float2 u = dice2(); float q = (1. - LEAN*LEAN)/(1. - LEAN + 2.*LEAN*u.x), c = (1. + LEAN*LEAN - q*q)/(2.*LEAN), s = sqrt(max(0., 1. - c*c)), f = 2.*PI*u.y; return mul(float3(s*cos(f), s*sin(f), c), basis(d)); }
/** Lamp light that the fog along this stretch turns towards us. Solid things cut shafts into it. */
void haze(float3 ro, float3 rd, float stop, float3 th) {
    float all = 0., won = 0., near = 0., mid = 0., a0 = 0., a1 = 0., u = dice(); uint one = NONE;
    [loop] for (uint i = 0; i < F.lamps; i++) {
        float q = dot(lamps[i].at - ro, rd), d = max(length(ro + rd*q - lamps[i].at), max(lamps[i].r*.5, .02)), x = atan(-q/d), y = atan((stop - q)/d);
        float w = (top3(lamps[i].color) + 1e-7)*(y - x)/d*exp(-thick(ro, rd, clamp(q, 0., stop))) + 1e-12; all += w; float k = w/all;
        if (u < k) { one = i; won = w; near = d; mid = q; a0 = x; a1 = y; u /= k; } else u = (u - k)/(1. - k);
    }
    if (one == NONE) return;
    float t = clamp(mid + near*tan(lerp(a0, a1, dice())), 0., stop); float3 p = ro + rd*t; float2 spot = dice2(); Aim a = aim(one, p, spot, dice()); if (a.chance <= 0.) return;
    float off = t - mid; float3 c = th*a.light/a.chance*density(p)*exp(-thick(ro, rd, t) - thick(p, a.dir, a.dist))*phase(dot(a.dir, rd))*(a1 - a0)*(near*near + off*off)/near*(all/won);
    float k = worth(c); if (k > 0.) { if (clear(p, a.dir, a.dist*.9998)) add(layerOf(one), c*k); }
}

float2 aperture(float2 u) {
    float sides = floor(F.lens.z);
    if (sides < 3.) return sqrt(u.x)*float2(cos(2.*PI*u.y), sin(2.*PI*u.y));
    float sector = sides*u.y, a = 2.*PI*floor(sector)/sides, b = a + 2.*PI/sides;
    return sqrt(u.x)*lerp(float2(cos(a), sin(a)), float2(cos(b), sin(b)), frac(sector));
}
float dielectric(float c, float eta) {
    float q = 1. - eta*eta*(1. - c*c); if (q <= 0.) return 1.;
    float z = sqrt(q), a = (eta*c - z)/(eta*c + z), b = (c - eta*z)/(c + eta*z); return .5*(a*a + b*b);
}
[numthreads(8, 8, 1)] void cinematic(uint3 id : SV_DispatchThreadID) {
    uint2 px = uint2(id.x, id.y + P.row); if (any(px >= F.size)) return;
    uint at = px.y*F.size.x + px.x; px.y += F.top; pixel = scramble(px.x + px.y*65536); turn = 0;
    [unroll] for (uint g = 0; g < 8; g++) sum[g] = 0.;
    float2 j = dice2(), jj = dice2();
    float3 ro = F.eye.xyz, rd = ray(px, (j + jj)*.8 - .3), th = 1.; float far = 0.;
    if (F.lens.y > 0. && F.lens.x > 0.) {
        float3 target = ro + rd*(F.lens.x/dot(rd, F.fwd.xyz)); float2 offset = F.lens.y*aperture(dice2());
        ro += F.right.xyz*offset.x + F.up.xyz*offset.y; rd = normalize(target - ro);
    }
    // Where the last turn happened and how likely its direction was: below 0 straight from the camera, 0 from fog, whose lamps `haze` has already counted.
    float chance = -1., pulls = 1.; float3 last = ro, lastN = 0.;
    // After a blurred bounce, later mirrors are blurred a little as well. Without this, rare paths leave single bright pixels.
    // `cone` is how wide the ray has spread. Once it covers several holes of a lamp, it sees their average.
    float blur = 0., cone = 0.; uint inside = NONE; int volumeSteps = 0;
    [loop] for (int b = 0; b < 14 + volumeSteps; b++) {
        Hit h = shoot(ro, rd, 6000.); float end = h.t; uint bulb = NONE, i;
        [loop] for (i = 0; i < F.lamps; i++) { if ((lamps[i].flags & 1) > 0 || lamps[i].count > 0) continue; float t = ball(ro, rd, lamps[i].at, lamps[i].r); if (t < end) { end = t; bulb = i; } }
        // One call to look() for every bounce keeps the shader half the size. The distance only decides how much small detail is worth drawing.
        bool solid = h.thing != NONE && bulb == NONE; Point q = (Point)0;
        if (solid) q = look(ro, rd, h, b == 0 ? h.t : max((far + h.t)*(blur > .3 ? 8. : 1.), blur >= .5 ? 500. : 0.));
        // What the camera sees first, whatever the fog does. At the edge of a lamp or the sky these stay 0.
        if (b == 0) {
            float3 lit = bulb != NONE ? lamps[bulb].color/(PI*lamps[bulb].r*lamps[bulb].r) : q.s.glow;
            store(guideAt(at, 0), float4(q.s.color, bright(lit))); store(guideAt(at, 1), float4(q.s.n, log2(min(end, 6000.) + .1)));
        }
        if (inside != NONE) {
            float4 medium = materials[things[inside].material].medium; float freePath = -log(max(1e-7, 1. - dice()))/max(1e-8, medium.w);
            th *= exp(-medium.rgb*(medium.w > 0. ? min(end, freePath) : end));
            if (medium.w > 0. && freePath < end) {
                ro += rd*freePath; far += freePath; float2 u = dice2(); float z = 2.*u.x - 1., r = sqrt(max(0., 1. - z*z)); rd = float3(r*cos(2.*PI*u.y), r*sin(2.*PI*u.y), z);
                chance = -1.; cone = 1.; volumeSteps = min(volumeSteps + 1, 48);
                if (b > 5) { float live = clamp(top3(th), .05, .96); if (dice() > live) break; th /= live; }
                continue;
            }
        } else if (F.zenith.w > 0. || F.mist.w > 0.) {
            if (F.lamps > 0) haze(ro, rd, end, th);
            float deep = -log(1. - dice());
            if (deep < thick(ro, rd, end)) {
                ro += rd*reach(ro, rd, deep, end); rd = scatter(rd); th *= CLEAR; chance = 0.; blur = max(blur, .5); cone = 1.; far += 1.;
                if (b > 3) { float live = clamp(top3(th), .05, .95); if (dice() > live) break; th /= live; }
                continue;
            }
        }
        if (bulb != NONE) {
            Lamp l = lamps[bulb]; float3 to = l.at - last; float s2 = min(l.r*l.r/dot(to, to), 1.), w = 1.;
            if (chance >= 0.) { float g = pull(bulb, last, lastN)/pulls*(1. + sqrt(1. - s2))/(2.*PI*s2); w = chance == 0. ? 0. : chance/(chance + g); }
            add(l.flags >> 1, th*w*l.color/(PI*l.r*l.r)); break;
        }
        if (!solid) { add(0, th*sky(rd)); break; }
        far += h.t; float3 v = -rd; Surface s = q.s;
        if (top3(s.soft) > 0.) {
            uint lamp = things[h.thing].lamp; float w = 1.;
            if (chance >= 0. && lamp > 0) { float3 to = q.p - last; float g = pull(lamp - 1, last, lastN)/pulls*top3(s.soft)/lamps[lamp - 1].total*dot(to, to)/max(abs(dot(q.face, rd)), 1e-4); w = chance == 0. ? 0. : chance/(chance + g); }
            add(lamp > 0 ? layerOf(lamp - 1) : 0, th*w*(cone*h.t > .05 ? s.soft : s.glow));
        }
        if (q.kind == GLOW) break;
        float ior = materials[things[h.thing].material].glow.w;
        if (ior > 1.) {
            bool exiting = inside == h.thing; float eta = exiting ? ior : 1./ior; float3 normal = s.n, transmitted = refract(rd, normal, eta);
            if (dot(reflect(rd, normal), q.face) <= 0. || dot(transmitted, q.face) > 0.) { normal = q.face; transmitted = refract(rd, normal, eta); }
            float f = dielectric(saturate(dot(v, normal)), eta);
            if (dot(transmitted, transmitted) < .5 || dice() < f) { rd = reflect(rd, normal); ro = q.p + .00015*q.face; }
            else { rd = normalize(transmitted); ro = q.p - .00015*q.face; inside = exiting ? NONE : h.thing; th *= eta*eta; }
            // A perfect interface has no competing lamp sample, even after a diffuse bounce.
            chance = -1.; continue;
        }
        s.rough = max(s.rough, blur); s.filmRough = max(s.filmRough, blur);
        float3 start = q.p + q.face*(.0004 + far*3e-5), o = odds(s, v);

        // Aim at one lamp.
        pulls = 0.; uint one = NONE; float won = 0., u = dice();
        [loop] for (i = 0; i < F.lamps; i++) { float w = pull(i, q.p, s.n); pulls += w; float k = w/pulls; if (u < k) { one = i; won = w; u /= k; } else u = (u - k)/(1. - k); }
        if (one != NONE) {
            float2 spot = dice2(); Aim a = aim(one, start, spot, dice());
            if (a.chance > 0. && dot(a.dir, q.face) > 0.) {
                float4 f = turned(s, v, a.dir, o); float g = a.chance*won/pulls; float3 l = th*f.rgb*a.light*exp(-thick(start, a.dir, a.dist))/((lamps[one].flags & 1) > 0 ? g : g + f.a);
                float k = worth(l); if (k > 0.) { if (clear(start, a.dir, a.dist*.9998 - .0005)) add(layerOf(one), l*k); }
            }
        }

        // Bounce.
        float r = dice(), soft = .5; float2 d = dice2();
        if (r < o.x) { rd = mirror(s.film, v, alpha(s.filmRough), d); soft = s.filmRough; }
        else if (r < o.x + o.y) { rd = baseMirror(s, v, d); soft = s.rough; }
        else { float z = 2.*PI*d.y, m = sqrt(d.x); rd = mul(float3(m*cos(z), m*sin(z), sqrt(max(0., 1. - d.x))), basis(s.n)); }
        // Seen from low down, a ripple would send light under the surface. Real water bounces it up again.
        if (q.kind == WATER && rd.z <= 0.) rd = normalize(float3(rd.xy, .0005 - rd.z));
        if (dot(rd, q.face) <= 0.) break;
        float4 f = turned(s, v, rd, o); if (f.a <= 0.) break;
        th *= f.rgb/f.a; chance = f.a; last = q.p; lastN = s.n; ro = start; blur = max(blur, soft*.7); cone = max(cone, r >= o.x + o.y ? 1. : soft*soft);
        if (b > 1) { float live = clamp(top3(th)*2., .05, 1.); if (dice() > live) break; th /= live; }
    }
    keep(at);
}
