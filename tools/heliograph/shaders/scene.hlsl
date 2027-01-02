// What every mode shares: the world on the graphics card, its materials, its sky, its fog and what a ray hits.
// src/pack.blood writes the records, and win/native.h has the same Frame and Pass.
struct Frame {
    float4 eye, right, up, fwd;                          // right.w and up.w: half the width and height of the view at 1 m
    float4 horizon, zenith, keyFrom, keyColor, ambient;  // .w: clouds, fog, height of the fog, exposure, reach of the occlusion
    float4 panorama, mist, radii, lens;
    float4 gain[8];                                      // the light desk
    uint2 size; uint lamps, atlas;                       // size: what the buffers hold, which can be a band of a taller picture
    float2 shown; uint fine, aces;
    uint mode, top, tall, chosen;                        // top: the band's first row in the picture. tall: rows in the whole picture. chosen: 1 + the object that was clicked
    float bloom, glare; uint old, greys;
    float split; uint pitch, layers, overlay_only;                // split: how much of the picture the pinned one covers. pitch: bytes in one of its rows
};
struct Pass { uint row, n, stride; };
struct Corner { float3 p; uint n; };                     // n: which way it faces in 22 bits, then the shade of its stone, how hollow its spot is, and how exposed
struct Thing {
    float4 inv[3], fwd[3];
    uint root, material, first, hidden;
    float power; uint lamp, seed, cutout;                // lamp: 1 + its place in lamps, or 0
    uint paper; uint3 spare;                             // paper: how far past each corner its place on the image is, or 0
};
struct Material {
    float4 a, b, c, d, glow;                             // d.w anisotropy, glow.w refractive index
    float4 normals, decal, rect, weather, medium;
    float4 detail, crust;
    float4 paint, response, mapping;
};
struct Lamp { float3 at; float r; float3 color; uint flags; float total; uint first, count, thing; };   // flags: 1 if the bulb is hidden, + 2 x its layer. count > 0: a glowing object, and its triangles in emitters
struct Emitter { uint tri; float edge; };

ConstantBuffer<Frame> F : register(b0);
ConstantBuffer<Pass> P : register(b1);
StructuredBuffer<Corner> corners : register(t0);
StructuredBuffer<Thing> things : register(t1);
StructuredBuffer<Material> materials : register(t2);
StructuredBuffer<Lamp> lamps : register(t3);
Texture2D<float4> images : register(t4);
SamplerState filtered : register(s0);
ByteAddressBuffer tris : register(t5);
StructuredBuffer<Emitter> emitters : register(t6);
RaytracingAccelerationStructure world : register(t7);
ByteAddressBuffer pinned : register(t8);
StructuredBuffer<float4> palette : register(t9);
// One picture per layer: layer 0 is the sky, and each group of lamps has its own. The fourth number adds up brightness squared, which tells the denoiser how noisy a spot is.
// After every pixel's layers come two guides for each: the surface's colour and how brightly it glows, then its direction and distance.
// Neighbouring pixels share cache lines during each pass over a light group.
RWStructuredBuffer<float4> light : register(u0);
// The denoiser's two copies hold half floats: the light, and how far off it probably is. Full floats pushed a still out of the card's memory, and cleaning it then took seconds.
RWStructuredBuffer<uint2> from : register(u1);
RWStructuredBuffer<uint2> into : register(u2);

static const float PI = 3.14159265;
static const uint STONE = 1, FLOOR = 2, METAL = 3, WATER = 4, DOTS = 5, GLOW = 6, NONE = 0xffffffffu;
static const uint WIREFRAME = 0, GREY = 1, FULLBRIGHT = 2, TEXTURED = 3, CLASSIC = 4, CINEMATIC = 5;

uint scramble(uint x) { x = (x ^ (x >> 16))*0x45d9f3bu; x = (x ^ (x >> 16))*0x45d9f3bu; return x ^ (x >> 16); }
float hash(int3 i) { uint3 q = uint3(i); return float(scramble((q.x*73856093u) ^ (q.y*19349663u) ^ (q.z*83492791u)) >> 8)/16777216.; }
float noise(float3 p) {
    int3 i = int3(floor(p)); float3 f = frac(p), w = f*f*(3. - 2.*f);
    return lerp(lerp(lerp(hash(i), hash(i + int3(1,0,0)), w.x), lerp(hash(i + int3(0,1,0)), hash(i + int3(1,1,0)), w.x), w.y),
                lerp(lerp(hash(i + int3(0,0,1)), hash(i + int3(1,0,1)), w.x), lerp(hash(i + int3(0,1,1)), hash(i + int3(1,1,1)), w.x), w.y), w.z);
}
float fbm(float3 p, int n) { float a = .5, s = 0.; [loop] for (int i = 0; i < n; i++) { s += a*(noise(p) - .5); p = p.yzx*2.03 + 7.1; a *= .5; } return s*2.; }
float3 unpackMarks(uint v) { return float3((v >> 22) & 15, (v >> 26) & 7, v >> 29)/float3(15., 7., 7.); }
float3 unpackNormal(uint v) {
    float2 e = float2(v & 2047, (v >> 11) & 2047)/1023. - 1.; float3 n = float3(e, 1. - abs(e.x) - abs(e.y));
    float t = max(-n.z, 0.); n.x += n.x >= 0. ? -t : t; n.y += n.y >= 0. ? -t : t; return normalize(n);
}
float3 rows(float4 m[3], float4 v) { return float3(dot(m[0], v), dot(m[1], v), dot(m[2], v)); }
float3 toWorld(uint t, float3 p) { return rows(things[t].fwd, float4(p, 1.)); }
float3 toLocal(uint t, float3 p) { return rows(things[t].inv, float4(p, 1.)); }
float3 turnOut(uint t, float3 d) { return rows(things[t].fwd, float4(d, 0.)); }
float3 turnIn(uint t, float3 d) { return rows(things[t].inv, float4(d, 0.)); }
uint layerOf(uint lamp) { return lamps[lamp].flags >> 1; }
float top3(float3 c) { return max(c.x, max(c.y, c.z)); }
float bright(float3 c) { return dot(c, float3(.2126, .7152, .0722)); }
/** Three directions as the rows of a matrix, with n last. mul(v, m) turns v out of it and mul(m, v) turns v into it. */
float3x3 basis(float3 n) {
    float s = n.z >= 0. ? 1. : -1., a = -1./(s + n.z), b = n.x*n.y*a;
    return float3x3(float3(1. + s*n.x*n.x*a, s*b, -s*n.x), float3(b, s + n.y*n.y*a, -n.y), n);
}

/** How much fog lies along a ray. It is thickest at the sea and thins out with height. */
float density(float3 p) {
    float k = F.zenith.w*exp(-max(p.z, -30.)/F.keyFrom.w);
    if (F.mist.w > 0.) { float3 q = (p - F.mist.xyz)/F.radii.xyz; k += F.mist.w*max(0., 1. - dot(q,q)); }
    return k;
}
float thick(float3 o, float3 d, float t) {
    float h = F.keyFrom.w, x = max(d.z*t/h, -60.);
    float baseFog = F.zenith.w*exp(-max(o.z, -30.)/h)*t*(abs(x) < 1e-3 ? 1. - x*.5 : (1. - exp(-x))/x);
    if (F.mist.w <= 0.) return baseFog;
    // Integrate the parabolic density inside the ellipsoid over the clipped chord.
    float3 a = (o - F.mist.xyz)/F.radii.xyz, b = d/F.radii.xyz;
    float k = dot(b,b), mid = -dot(a,b)/k; float3 q = a + b*mid; float peak = 1. - dot(q,q);
    if (peak <= 0.) return baseFog;
    float r = sqrt(peak/k), lo = max(-mid, -r), hi = min(t - mid, r);
    if (lo >= hi) return baseFog;
    return baseFog + F.mist.w*(hi - lo)*max(0., peak - k*(hi*hi + hi*lo + lo*lo)/3.);
}
/** The distance at which a ray has met that much fog. */
float reach(float3 o, float3 d, float q, float end) {
    if (F.mist.w > 0.) {
        float lo = 0., hi = end;
        [loop] for (int i = 0; i < 22; i++) { float m = (lo + hi)*.5; if (thick(o,d,m) < q) lo = m; else hi = m; }
        return (lo + hi)*.5;
    }
    float h = F.keyFrom.w, k = F.zenith.w*exp(-max(o.z, -30.)/h), y = q*d.z/(h*k);
    return abs(y) < 1e-3 ? q/k*(1. + y*.5) : -h/d.z*log(max(1. - y, 1e-9));
}

// Every image sits in one sheet of half floats. Atlas in src/pack.blood packs it in columns of 64 pixels.
float4 texel(float3 tile, int2 xy, bool2 wrap) {
    int2 size = int2(tile.xy), q = select(wrap, ((xy % size) + size) % size, clamp(xy, int2(0,0), size - 1));
    uint corner = uint(tile.z); uint2 at = uint2(q) + uint2((corner >> 14)*64, corner & 16383);
    return images.Load(int3(at, 0));
}
float4 sampleMap(float3 tile, float2 uv, bool2 wrap) {
    if (!any(wrap)) {
        uint w, h;
        images.GetDimensions(w, h);
        uint corner = uint(tile.z);
        float2 origin = float2((corner >> 14)*64, corner & 16383);
        return images.SampleLevel(filtered, (origin + clamp(uv*tile.xy, .5, tile.xy - .5))/float2(w, h), 0.);
    }
    float2 p = uv*tile.xy - .5, f = frac(p); int2 q = int2(floor(p));
    return lerp(lerp(texel(tile, q, wrap), texel(tile, q + int2(1,0), wrap), f.x), lerp(texel(tile, q + int2(0,1), wrap), texel(tile, q + int2(1,1), wrap), f.x), f.y);
}
/** Where an image lies on a surface: this spot in metres right of and above the image's middle, and which ways its right and top point. */
struct Chart { float2 at; float3 right, up; };
Chart chartFrom(float2 at, float3 right, float3 up) { Chart c; c.at = at; c.right = right; c.up = up; return c; }
/** A place on the image from 0 to 1, and -1 along each axis where it runs backwards. Past its edges it's mirrored, so it meets itself without a seam. */
float4 fold(Material m, float2 at) {
    float2 t = frac((float2(at.x, -at.y)/float2(m.paint.w, m.response.w) + .5)*.5)*2.; bool2 back = t > 1.;
    return float4(select(back, 2. - t, t), select(back, float2(-1,-1), float2(1,1)));
}
uint3 cornersOf(uint tri) { return tris.Load3(tri*12); }
float2 paperAt(uint3 i, uint paper, float2 b) { return corners[i.x + paper].p.xy*(1. - b.x - b.y) + corners[i.y + paper].p.xy*b.x + corners[i.z + paper].p.xy*b.y; }
bool openAt(uint t, uint tri, float3 p, float2 b) {
    Material m = materials[things[t].material]; uint paper = things[t].paper; float2 at = p.xz;
    if (paper > 0) at = paperAt(cornersOf(tri), paper, b);
    return sampleMap(m.paint.xyz, fold(m, at).xy, false).a < .5;
}

// ---------- rays ----------
struct Hit { float t; uint thing, tri; float2 b; };
/** Only things with cutouts come back to the shader for a closer look. The card settles every other triangle by itself. */
template<uint FLAGS> Hit cast(float3 o, float3 d, float end, uint mask = 0xff) {
    RayQuery<FLAGS | RAY_FLAG_SKIP_PROCEDURAL_PRIMITIVES> q;
    RayDesc r; r.Origin = o; r.TMin = 1e-5; r.Direction = d; r.TMax = end;
    q.TraceRayInline(world, 0, mask, r);
    while (q.Proceed()) {
        uint t = q.CandidateInstanceID();
        float3 p = q.CandidateObjectRayOrigin() + q.CandidateObjectRayDirection()*q.CandidateTriangleRayT();
        if (!openAt(t, things[t].first + q.CandidatePrimitiveIndex(), p, q.CandidateTriangleBarycentrics())) q.CommitNonOpaqueTriangleHit();
    }
    Hit h; h.t = end; h.thing = NONE; h.tri = 0; h.b = 0.;
    if (q.CommittedStatus() == COMMITTED_TRIANGLE_HIT) {
        h.t = q.CommittedRayT(); h.thing = q.CommittedInstanceID(); h.tri = things[h.thing].first + q.CommittedPrimitiveIndex(); h.b = q.CommittedTriangleBarycentrics();
    }
    return h;
}
Hit shoot(float3 o, float3 d, float end) { return cast<RAY_FLAG_NONE>(o, d, end); }
/** Stops at the first thing in the way, which is all a shadow needs. */
Hit block(float3 o, float3 d, float end) { return cast<RAY_FLAG_ACCEPT_FIRST_HIT_AND_END_SEARCH>(o, d, end); }
bool clear(float3 o, float3 d, float end) { return end <= 1e-5 || block(o, d, end).thing == NONE; }

float3 sky(float3 d) {
    if (F.panorama.x > 0.) {
        float2 uv = float2(frac(.5 + atan2(d.x, d.y + 1e-9)/(2.*PI) - F.panorama.w), acos(clamp(d.z, -1., 1.))/PI);
        return sampleMap(F.panorama.xyz, uv, bool2(true, false)).rgb;
    }
    float h = saturate(d.z); float3 c = lerp(F.horizon.rgb, F.zenith.rgb, pow(h, .6));
    if (F.horizon.w > 0. && d.z > 0.) {
        float3 q = float3(d.xy/(d.z + .16), 3.); float big = fbm(q*.9, 3), n = fbm(q*float3(1.5, 2.3, 1.) + big*1.3, 6);
        float k = 1. + F.horizon.w*(n*1.5 + big*.8)*smoothstep(.0, .22, d.z); c *= .22 + log(1. + exp((k - .22)*5.))/5.;
    }
    return max(c, 0.);
}

// ---------- surfaces ----------
// A surface is a base under a film of water. `glow` has every lit hole, and `soft` is the same light spread evenly, for rays too blurred to tell.
struct Surface { float3 color; float rough; float3 n; float metal; float3 film; float filmRough; float3 glow; float coat; float3 soft; float f0; float3 grain; float aniso, cavity; };
static const float COVER = .020831;   // The average of the dots pattern below. src/pack.blood uses the same number. Change them together.
float3 spread(uint t, float3 n) {
    uint m = things[t].material;
    return materials[m].glow.rgb*things[t].power*(uint(materials[m].a.w) == DOTS ? (abs(dot(things[t].inv[1].xyz, n)) > .5 ? COVER : 0.) : 1.);
}
float relief(float3 p, Material m, float dist) { float3 q = p*m.c.z*m.d.xyz; return fbm(q, dist > 25. ? 3 : 5) + .35*abs(fbm(q*3.1 + 5., 2)); }
float swell(float2 p, float t) {
    float h = .060*noise(float3(p*float2(.30, .42), 1.)) + .022*noise(float3(p*float2(.9, 1.5), 2.));
    if (t < 250.) h += .007*noise(float3(p*float2(2.3, 3.9), 3.)) + .0022*noise(float3(p*float2(6., 9.), 4.));
    return h;
}
// `n0` is the smoothed normal and `face` the real one. Light goes by the real one, or a thin plate's dark edge would shine.
Surface baseSurface(uint t, Material m, float3 p, float3 at, float3 n0, float3 face, float dist, float3 marks) {
    uint kind = uint(m.a.w);
    Surface s; s.color = m.a.rgb; s.rough = m.b.w; s.n = n0; s.metal = m.c.x; s.film = n0; s.filmRough = .1; s.coat = 0.;
    s.soft = spread(t, face); s.glow = s.soft; s.f0 = .04; s.grain = 0.; s.aniso = 0.; s.cavity = 1.;
    if (kind == 0 || kind == GLOW) return s;
    if (kind == WATER) {
        float e = .012 + dist*.0006; float2 x = float2(e, 0.), y = float2(0., e);
        s.n = normalize(float3(swell(at.xy - x, dist) - swell(at.xy + x, dist), swell(at.xy - y, dist) - swell(at.xy + y, dist), 2.*e));
        s.film = s.n; s.f0 = .02; return s;
    }
    float wide = fbm(p*.55, 4), fine = fbm(p*m.c.z*m.d.xyz*1.7 + 3., 4);
    s.color = lerp(m.a.rgb, m.b.rgb, saturate(.5 + (marks.x - .5)*.8 + wide*.9 + fine*.8));
    // Every stone has its own shade. Dirt and damp gather in hollows, and edges that get knocked are paler.
    s.color *= (.78 + .44*marks.x)*(1. - .55*marks.y)*(1. + .45*marks.z*(1. - marks.y));
    if (m.c.y > 0. && dist < 400.) {
        float e = max(.0015, dist*.0009), h = relief(p, m, dist);
        float3 g = float3(relief(p + float3(e, 0., 0.), m, dist), relief(p + float3(0., e, 0.), m, dist), relief(p + float3(0., 0., e), m, dist)) - h, w = turnOut(t, g);
        s.n = normalize(n0 - (w - n0*dot(w, n0))*(m.c.y*.02/e)); s.color *= clamp(1. + h*.5, .6, 1.5);
    }
    if (kind == METAL) { float rust = smoothstep(.05, .45, wide + fine*.5); s.color = lerp(m.a.rgb, m.b.rgb, rust); s.rough = lerp(m.b.w, .8, rust); s.metal = m.c.x*(1. - rust*.8); }
    // Water fills the small relief on flat ground and only softens it on a wall, where it runs off in streaks.
    if (m.c.w > 0.) {
        float level = smoothstep(.55, .9, n0.z), pool = smoothstep(-.35, .25, fbm(at*.55 + 4., 3)), run = smoothstep(-.30, .30, fbm(at*float3(1.1, 1.1, .22) + 9., 3));
        s.coat = saturate(m.c.w*lerp(run, 1.6*pool, level)); s.film = normalize(lerp(s.n, n0, lerp(.25, .5 + .42*s.coat, level)));
        s.filmRough = lerp(.30, lerp(.14, .07, level), s.coat); s.f0 = lerp(.04, .006, s.coat); s.color *= 1. - .45*s.coat*(1. - s.metal);
    }
    if (kind == DOTS && abs(dot(things[t].inv[1].xyz, face)) > .5) {
        s.glow = 0.; float cell = .105; float2 q = p.xz/cell; int2 i = int2(floor(q)); float r = hash(int3(i, int(things[t].seed)));
        float d = length(frac(q) - .5 - (float2(hash(int3(i, 3)), hash(int3(i, 4))) - .5)*.35)*cell, size = lerp(.007, .020, r*r);
        if (r > .30 && d < size) { s.glow = m.glow.rgb*things[t].power*lerp(.15, 1., r*r*r); s.color = 0.; s.metal = 0.; s.rough = .9; s.coat = 0.; } else if (d < .022) s.color *= .35;
    }
    return s;
}
struct Detail { float gain; float3 slope; float roughness; };
Detail readDetail(float4 tile, float3 p, float3 n) {
    float3 q = p/max(.001, tile.w), axes = n*n, w = axes*axes*axes, weights = w/max(1e-6, w.x + w.y + w.z);
    float4 x = 0., y = 0., z = 0.;
    // The scan's second coordinate runs down a wall. Its slope must turn with the projection.
    if (weights.x > .001) x = weights.x*sampleMap(tile.xyz, frac(float2(q.y, -q.z)), true);
    if (weights.y > .001) y = weights.y*sampleMap(tile.xyz, frac(float2(q.x, -q.z)), true);
    if (weights.z > .001) z = weights.z*sampleMap(tile.xyz, frac(q.xy), true);
    float3 slope = float3(y.g + z.g, x.g + z.b, -x.b - y.b);
    Detail d; d.gain = x.r + y.r + z.r; d.slope = slope - n*dot(n, slope); d.roughness = x.a + y.a + z.a; return d;
}
struct Swatch { float4 base; float3 slope; float rough, metal; };
void addSwatch(inout Swatch s, Material m, Chart c, float k) {
    float4 f = fold(m, c.at), base = sampleMap(m.paint.xyz, f.xy, false), r = sampleMap(m.response.xyz, f.xy, false);
    s.base += base*k; s.slope += (r.x*f.z*c.right + r.y*f.w*c.up)*k; s.rough += r.z*k; s.metal += r.w*k;
}
/** The image from the front, the side and above, mixed by which way the surface faces. */
void wrapped(inout Swatch s, Material m, float3 p0, float3 n, uint seed) {
    // Each object starts on one of the image's mirrored copies, near its middle, so a small one never shows the fold.
    float3 roll = float3(uint3(seed, seed >> 10, seed >> 20) & 1023)/256., p = p0 + (floor(roll) + frac(roll)*.5 - .25)*m.paint.w;
    float3 sharp = pow(abs(n), 8.), k = sharp/(sharp.x + sharp.y + sharp.z);
    if (k.x > .004) addSwatch(s, m, chartFrom(p.yz, float3(0,1,0), float3(0,0,1)), k.x);
    if (k.y > .004) addSwatch(s, m, chartFrom(p.xz, float3(1,0,0), float3(0,0,1)), k.y);
    if (k.z > .004) addSwatch(s, m, chartFrom(p.xy, float3(1,0,0), float3(0,1,0)), k.z);
}
Surface surface(uint t, float3 at, float3 n0, float3 face, float dist, float3 marks, Chart chart) {
    Material m = materials[things[t].material]; float3 p = toLocal(t, at);
    Surface s = baseSurface(t, m, p, at, n0, face, dist, marks);
    if (m.paint.x == 0. && m.d.w == 0. && m.normals.x == 0. && m.detail.x == 0. && m.decal.x == 0. && all(m.weather.yzw == 0.)) return s;
    float3 n = turnIn(t, n0); bool charted = any(chart.right != 0.);
    if (m.paint.x > 0. && (charted || m.mapping.z > 0. || abs(n.y) > .85)) {
        Swatch k = (Swatch)0;
        if (charted) addSwatch(k, m, chart, 1.);
        else if (m.mapping.z > 0.) wrapped(k, m, p, n, scramble(things[t].seed));
        else addSwatch(k, m, chartFrom(p.xz, float3(1,0,0), float3(0,0,1)), 1.);
        float fade = 1. - smoothstep(8., 36., dist/max(.001, m.paint.w));
        float3 bump = turnOut(t, k.slope - n*dot(n, k.slope))*m.mapping.x*fade;
        s.color = k.base.rgb; s.rough = clamp(k.rough, .035, 1.); s.metal = k.metal;
        if (m.mapping.y > 0.) {
            s.coat = k.base.a; s.film = normalize(s.n + bump); s.filmRough = s.rough;
            // Water on the front of clear glass bends what's behind it.
            if (m.glow.w > 1. && n.y < 0.) s.n = s.film;
        } else {
            s.n = normalize(s.n + bump);
            // Water lies flatter than what it covers, and collects in pools on level ground.
            if (m.c.w > 0.) {
                s.coat = saturate(m.c.w*lerp(1., 1.6*smoothstep(-.35, .25, fbm(at*.55 + 4., 3)), smoothstep(.7, .95, n0.z)));
                s.filmRough = lerp(.22, .06, s.coat); s.f0 = lerp(.04, .006, s.coat); s.color *= 1. - .35*s.coat*(1. - s.metal);
            }
            s.film = normalize(n0 + bump*(1. - .85*s.coat));
            if (things[t].cutout == 0) s.cavity = k.base.a;
        }
    }
    uint seed = scramble(things[t].seed);
    float3 offset = float3(uint3(seed, seed >> 10, seed >> 20) & 1023)/1024.;
    bool raised = uint(m.a.w) != STONE || m.c.y > 0.;
    if (m.detail.x > 0. && dist < 60.*m.detail.w) {
        Detail d = readDetail(m.detail, p + offset*m.detail.w, n);
        float near = dist/m.detail.w, fade = 1. - smoothstep(12., 60., near);
        float3 bump = turnOut(t, d.slope)*(1. - smoothstep(3., 22., near));
        s.color *= lerp(1., d.gain, fade); s.rough = clamp(s.rough + d.roughness*fade, .04, 1.);
        if (raised) { s.n = normalize(s.n + bump); s.film = normalize(s.film + bump*(1. - .85*s.coat)); }
    }
    if (m.normals.x > 0.) {
        float3 axis = abs(n.x) > .8 ? float3(0,1,0) : float3(1,0,0), u = turnOut(t, axis), tangent = normalize(u - n0*dot(u, n0)), bitangent = cross(n0, tangent);
        float3 plane = abs(n.x) > .8 ? float3(sign(n.x),0,0) : abs(n.y) > abs(n.z) ? float3(0,sign(n.y),0) : float3(0,0,sign(n.z));
        float2 uv = float2(dot(p, axis), dot(p, cross(plane, axis)))/max(.001, m.decal.w);
        float3 normal = 2.*sampleMap(m.normals.xyz, frac(uv), true).xyz - 1.;
        float fade = 1. - smoothstep(.3, 1., dist*.001/max(.001, m.decal.w));
        float3 change = (normal.x*tangent + normal.y*bitangent)*fade*m.normals.w/max(.1, normal.z);
        s.n = normalize(s.n + change); s.film = normalize(s.film + change*(1. - .85*s.coat));
    }
    if (any(m.weather.yzw > 0.)) {
        float trail = fbm(at*float3(6., 6., .56), 3), tide = at.z - m.weather.x + .09*trail, edge = saturate(marks.z*(1. - marks.y)*m.weather.z);
        float salt = saturate(m.weather.y*(exp(-abs(tide)*9.) + .48*marks.y + .55*max(0., trail))*(1. - edge));
        if (m.crust.x > 0. && dist < 35.*m.crust.w) {
            Detail deposits = readDetail(m.crust, p + offset*m.crust.w, n); float amount = 1. - smoothstep(8., 35., dist/m.crust.w);
            salt *= lerp(1., smoothstep(.65, 2.15, deposits.gain), amount);
            if (raised) s.n = normalize(s.n + turnOut(t, deposits.slope)*salt*amount);
        }
        float pits = smoothstep(.67, .91, noise(p*124.))*(1. - smoothstep(3., 13., dist));
        float scratches = smoothstep(.72, .91, noise(p*float3(6., 120., 260.)))*m.weather.w*(1. - smoothstep(2., 9., dist));
        s.rough = clamp(lerp(s.rough, .82, salt) - .28*edge + .36*scratches + .15*pits, .055, 1.);
        s.color = lerp(s.color, float3(.51, .48, .40), salt*.68)*(1. + .32*scratches - .35*pits); s.metal *= 1. - salt;
        s.coat = saturate(s.coat + m.c.w*(1. - smoothstep(-.08, .16, tide))*.55); s.filmRough = clamp(s.filmRough + .12*salt - .055*edge, .035, .6);
    }
    if (m.decal.x > 0. && n.y < -.85) {
        float2 uv = (p.xz - m.rect.xy)*float2(1., -1.)/m.rect.zw + .5;
        if (all(uv >= 0.) && all(uv <= 1.)) { float4 ink = sampleMap(m.decal.xyz, uv, false); s.color = lerp(s.color, ink.rgb, ink.a); s.rough = lerp(s.rough, .39, ink.a); s.metal *= 1. - ink.a; }
    }
    s.grain = turnOut(t, charted ? chart.right : float3(1,0,0)); s.aniso = clamp(m.d.w, -.95, .95);
    return s;
}

// ---------- the camera, and what a ray finds where it lands ----------
/** Which ways the image's right and top point across one triangle, from where its corners lie on the image. */
Chart chartOf(uint3 i, uint paper, float2 b) {
    float3 a = corners[i.x].p, e1 = corners[i.y].p - a, e2 = corners[i.z].p - a;
    float2 o = corners[i.x + paper].p.xy, u = corners[i.y + paper].p.xy - o, v = corners[i.z + paper].p.xy - o; float way = u.x*v.y > u.y*v.x ? 1. : -1.;
    float3 right = (e1*v.y - e2*u.y)*way, up = (e2*u.x - e1*v.x)*way; float r = length(right), s = length(up); float2 at = paperAt(i, paper, b);
    // A sliver has no direction of its own.
    if (min(r, s) < 1e-12) return chartFrom(at, float3(1,0,0), float3(0,0,1));
    return chartFrom(at, right/r, up/s);
}
struct Point { float3 p, face; Surface s; uint kind; };
Point look(float3 ro, float3 rd, Hit h, float dist) {
    uint3 i = cornersOf(h.tri); Corner a = corners[i.x], b = corners[i.y], c = corners[i.z]; float3 k = float3(1. - h.b.x - h.b.y, h.b);
    Point q; q.p = ro + rd*h.t; q.face = normalize(turnOut(h.thing, cross(b.p - a.p, c.p - a.p)));
    float3 n = normalize(turnOut(h.thing, unpackNormal(a.n)*k.x + unpackNormal(b.n)*k.y + unpackNormal(c.n)*k.z));
    if (dot(q.face, rd) > 0.) q.face = -q.face;
    if (dot(n, q.face) < 0.) n = -n;
    Chart chart = (Chart)0; uint paper = things[h.thing].paper; if (paper > 0) chart = chartOf(i, paper, h.b);
    q.s = surface(h.thing, q.p, n, q.face, dist, unpackMarks(a.n)*k.x + unpackMarks(b.n)*k.y + unpackMarks(c.n)*k.z, chart);
    if (dot(q.s.n, rd) > -.02) q.s.n = normalize(q.s.n - rd*(dot(q.s.n, rd) + .02));
    if (dot(q.s.film, rd) > -.02) q.s.film = normalize(q.s.film - rd*(dot(q.s.film, rd) + .02));
    q.kind = uint(materials[things[h.thing].material].a.w); return q;
}
float3 ray(uint2 px, float2 j) { float2 s = (float2(px) + j)/float2(F.size.x, F.tall)*2. - 1.; return normalize(F.fwd.xyz + F.right.xyz*s.x*F.right.w - F.up.xyz*s.y*F.up.w); }
/** Takes the light and its variance. A half float can't hold a variance this small, so it keeps the square root. */
uint2 pack(float3 c, float variance) { uint4 h = f32tof16(min(float4(c, sqrt(variance)), 65000.)); return h.xz | (h.yw << 16); }
float4 unpack(uint2 v) { float4 c = f16tof32(uint4(v.x & 65535, v.x >> 16, v.y & 65535, v.y >> 16)); c.w *= c.w; return c; }
uint layerAt(uint pixel, uint g) { return g*F.size.x*F.size.y + pixel; }
uint guideAt(uint pixel, uint g) { return F.size.x*F.size.y*F.layers + pixel*2 + g; }
void store(uint i, float4 v) { light[i] = P.n == 0 ? v : light[i] + v; }
static float3 sum[8];
void add(uint layer, float3 c) {
    if (F.fine > 1) sum[0] += c*F.gain[layer].rgb;
    else sum[layer] += c;
}
void keep(uint at) {
    [unroll] for (uint g = 0; g < LAYERS; g++) if (g < F.layers) {
        float3 c = sum[g]; if (any(isnan(c)) || top3(c) > 1e9) c = 0.;
        float b = bright(c); store(layerAt(at, g), float4(c, b*b));
    }
}

float3 encode(float3 c) { return select(c < .0031308, c*12.92, 1.055*pow(max(c, 1e-8), 1./2.4) - .055); }
/**
 * Bends any brightness into what a screen can show. The curve works on the strongest of the three colours and carries the
 * other two along, so a red lamp stays red however bright it is. A curve on each colour alone turns every bright lamp white.
 */
float3 film(float3 c) {
    if (F.aces) {
        // Fitted ACES RRT and sRGB display transform. The display transfer function follows downsampling.
        float3 v = mul(c, float3x3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777));
        float3 fit = (v*(v + .0245786) - .000090537)/(v*(.983729*v + .432951) + .238081);
        return saturate(mul(fit, float3x3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602)));
    }
    float m = top3(c); if (m <= 1e-7) return 0.; float k = pow(m, 1.32), y = k/(k + .58);
    // Very bright light still loses some colour, as it does to the eye: up to two fifths of it, over six stops.
    return y*pow(max(c/m, 1e-4), 1. - .4*smoothstep(0., 6., log2(m)));
}
