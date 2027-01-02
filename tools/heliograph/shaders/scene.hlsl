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
    float4 markRight, markUp, markOut, markAt;             // .w: half width, half height, depth and wrapping radius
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
    float4 normals, groove, weather, medium;             // groove.x: repeat in metres, yzw: the original dial image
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
ByteAddressBuffer stamps : register(t7);                 // where each object's marks are, then the marks. src/stamp.blood writes it
RaytracingAccelerationStructure world : register(t8);
ByteAddressBuffer pinned : register(t9);
StructuredBuffer<float4> palette : register(t10);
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
float4 foldBy(float2 size, float2 at) {
    float2 t = frac((float2(at.x, -at.y)/size + .5)*.5)*2.; bool2 back = t > 1.;
    return float4(select(back, 2. - t, t), select(back, float2(-1,-1), float2(1,1)));
}
float4 fold(Material m, float2 at) { return foldBy(float2(m.paint.w, m.response.w), at); }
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
// Marks add the rest: `ember` is light they give off in `layer`, `ink` is the paint that covers `cover` of the spot, `etch` is how rough they make clear glass,
// `top` is the uppermost one plus 1 and `picked` shows the one that was clicked. `dust` is how much dirt lies over them.
struct Surface {
    float3 color; float rough; float3 n; float metal; float3 film; float filmRough; float3 glow; float coat; float3 soft; float f0; float3 grain; float aniso, cavity;
    float3 ember; uint layer; float3 ink; float cover, etch, picked, dust; uint top;
};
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
    Surface s = (Surface)0; s.color = m.a.rgb; s.rough = m.b.w; s.n = n0; s.metal = m.c.x; s.film = n0; s.filmRough = .1; s.coat = 0.;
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
void detailed(inout Surface s, uint t, Material m, float3 p, float3 at, float3 n0, float dist, float3 marks, Chart chart) {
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
        float2 uv = float2(dot(p, axis), dot(p, cross(plane, axis)))/max(.001, m.groove.x);
        float3 normal = 2.*sampleMap(m.normals.xyz, frac(uv), true).xyz - 1.;
        float fade = 1. - smoothstep(.3, 1., dist*.001/max(.001, m.groove.x));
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
        s.dust = saturate(salt*.8 + pits*.35);
    }
    s.grain = turnOut(t, charted ? chart.right : float3(1,0,0)); s.aniso = clamp(m.d.w, -.95, .95);
}

// ---------- marks: paint, dirt, water, light and grooves on whatever lies inside their box ----------
// The same numbers as in src/stamp.blood and src/scene.blood.
static const uint AROUND = 8, FOLLOWS = 16, FRESH = 32, BLOCKED = 64, WORN = 128, CUTOUT = 256;
static const uint SETS_COLOR = 1, SETS_ROUGH = 2, SETS_METAL = 4, SETS_WET = 8, SETS_GLOW = 16, SETS_IMAGE = 32;
static const float RIM = 4.;
static bool reduced = false;   // raster.hlsl draws with a sheet a quarter as wide
float4 previewMap(float3 tile, float2 uv) {
    uint w, h; images.GetDimensions(w, h); uint corner = uint(tile.z);
    return images.SampleLevel(filtered, (float2((corner >> 14)*64, corner & 16383) + clamp(uv*tile.xy, 2., tile.xy - 2.))/(4.*float2(w, h)), 0.);
}
float4 markMap(float3 tile, float2 uv) { return reduced ? previewMap(tile, uv) : sampleMap(tile, uv, false); }

// Existing materials with 'decal scale_marks' use the dial's original 1.04 m face and 10 cm offset.
void dialInk(inout Surface s, Material m, float3 p, float3 n) {
    if (n.y >= -.85) return;
    float2 uv = (p.xz - float2(0., .1))*float2(1., -1.)/1.04 + .5;
    if (any(uv < 0.) || any(uv > 1.)) return;
    float4 ink = markMap(m.groove.yzw, uv);
    s.color = ink.rgb + (1. - ink.a)*s.color; s.rough = lerp(s.rough, .39, ink.a); s.metal *= 1. - ink.a;
}

/** Everything a mark's `amount` can ask about one spot. */
struct Spot { float2 at; float deep, edge, facing, height, hollow, exposed; float3 p; };
/** Runs the steps that src/rule.blood made of `amount`. */
float amountAt(uint rule, uint steps, Spot q) {
    float r[32] = (float[32])0; float v = 1.;
    [loop] for (uint i = 0; i < min(steps, 32); i++) {
        uint2 s = stamps.Load2(rule + i*8); float k = asfloat(s.y), a = r[(s.x >> 8) & 31], b = r[(s.x >> 16) & 31], c = r[(s.x >> 24) & 31];
        switch (s.x & 255) {
            case 0: v = k; break;
            case 1: v = q.facing; break;
            case 2: v = q.height; break;
            case 3: v = q.at.x; break;
            case 4: v = q.at.y; break;
            case 5: v = q.deep; break;
            case 6: v = -q.edge; break;
            case 7: v = q.hollow; break;
            case 8: v = q.exposed; break;
            case 9: v = noise(q.p/max(a, 1e-4)); break;
            case 10: v = a + b; break;
            case 11: v = a - b; break;
            case 12: v = a*b; break;
            case 13: v = abs(b) > 1e-9 ? a/b : 0.; break;
            case 14: v = min(a, b); break;
            case 15: v = max(a, b); break;
            case 16: v = abs(a); break;
            case 17: v = sin(a); break;
            case 18: v = cos(a); break;
            case 19: v = sqrt(max(a, 0.)); break;
            case 20: { float x = saturate((c - a)/(abs(b - a) > 1e-9 ? b - a : 1e-9)); v = x*x*(3. - 2.*x); break; }
            case 21: v = a < b ? 1. : 0.; break;
            case 22: v = a > .5 ? b : c; break;
            case 23: v = a <= b ? 1. : 0.; break;
            case 24: v = a == b ? 1. : 0.; break;
            case 25: v = a != b ? 1. : 0.; break;
        }
        r[i] = v;
    }
    return saturate(v);
}
/** Where a mark that follows a curved surface puts this spot. False where it doesn't reach. */
bool followed(uint grid, uint cells, float reach, float4 box, float3 q, out float2 at) {
    uint3 n = uint3(cells & 1023, (cells >> 10) & 1023, cells >> 20); float3 f = (q + float3(box.xy, box.z - box.w))/float3(2.*box.xy, box.z)*float3(n - 1);
    at = 0.; if (any(f < 0.) || any(f > float3(n - 1))) return false;
    uint3 c = min(uint3(f), n - 2); f -= float3(c); float all = 0.;
    [loop] for (uint i = 0; i < 8; i++) {
        uint3 k = c + uint3(i & 1, (i >> 1) & 1, i >> 2); uint v = stamps.Load(grid + ((k.z*n.y + k.y)*n.x + k.x)*4); if (v == 0x80008000u) continue;
        float3 w3 = lerp(1. - f, f, float3(k - c)); float w = w3.x*w3.y*w3.z; at += w*float2(int2(v << 16, v) >> 16)/32767.; all += w;
    }
    if (all < .3) return false;
    at *= reach/all; return true;
}
/** `p` and `n` are the spot and the way the mesh faces there, as the object sees them. `wear` is the shade, hollow and exposure of carved stone. */
void stamped(inout Surface s, uint t, float3 p, float3 n, float3 wear, float dist) {
    uint2 list = stamps.Load2(t*8); float pixel = dist*2.*F.right.w/float(F.size.x);
    [loop] for (uint i = 0; i < list.y; i++) {
        uint o = list.x + i*64; float4 x = asfloat(stamps.Load4(o)), y = asfloat(stamps.Load4(o + 16)), z = asfloat(stamps.Load4(o + 32)); uint3 to = stamps.Load3(o + 48);
        float4 box = asfloat(stamps.Load4(to.x)); uint4 g = stamps.Load4(to.x + 16);
        float3 q = float3(dot(x, float4(p, 1.)), dot(y, float4(p, 1.)), dot(z, float4(p, 1.))), m = float3(dot(x.xyz, n), dot(y.xyz, n), dot(z.xyz, n)), right = x.xyz, up = y.xyz;
        float2 at = q.xy; float deep = box.w - q.z, facing = m.z;
        if (g.x & AROUND) {
            float radius = asfloat(stamps.Load(to.x + 92)), r = length(q.xz); float2 d = q.xz/max(r, 1e-6);
            at.x = atan2(d.x, d.y)*radius; deep = radius + box.w - r; facing = dot(m.xz, d); right = x.xyz*d.y - z.xyz*d.x;
        }
        if (deep < 0. || deep > box.z) continue;
        if (g.x & FOLLOWS) {
            uint3 v = stamps.Load3(to.x + 144);
            if (!followed(v.x, v.y, asfloat(v.z), box, q, at)) continue;
            right = normalize(right - n*dot(n, right) + 1e-6); up = cross(n, right);
        }
        float px = pixel/max(.25, abs(facing)), rest = smoothstep(asfloat(g.z), asfloat(g.w), facing)*saturate((box.z - deep)/(.05*box.z));
        float2 over = abs(at) - box.xy; float edge = max(over.x, over.y); if (edge > px || rest <= 0.) continue;
        uint kind = g.x & 7, sets = g.y; float4 c0 = asfloat(stamps.Load4(to.x + 32)), c1 = asfloat(stamps.Load4(to.x + 48)), c2 = asfloat(stamps.Load4(to.x + 64));
        bool clicked = F.chosen == (0x80000000u | to.z); if (clicked) s.picked = max(s.picked, saturate(1.6 + edge/max(px, 1e-6)));

        // ---------- its shape ----------
        float2 uv = float2(at.x, -at.y)/(2.*box.xy) + .5, out2 = over.x > over.y ? float2(sign(at.x), 0.) : float2(0., sign(at.y)); float4 plate = 0.;
        if (kind == 1) { float2 e = at/box.xy, k2 = e/box.xy; float k1 = length(e), l = max(length(k2), 1e-6); edge = k1 > 1e-6 ? k1*(k1 - 1.)/l : -min(box.x, box.y); out2 = k2/l; }
        else if (kind > 1) {
            float3 tile = asfloat(stamps.Load3(to.x + 80)); if (kind == 2) uv = (uv*(tile.xy - 2.*RIM) + RIM)/tile.xy;
            plate = markMap(tile, uv); if (kind == 2) { edge = plate.a*2.*box.x; out2 = plate.xy; }
        }
        float k = c2.y > 0. ? smoothstep(0., c2.y, -edge) : saturate(.5 - edge/max(px, 1e-6));
        if (kind == 3 || (g.x & CUTOUT)) k *= plate.a;

        // ---------- what stands in its way, and how much of it there is ----------
        Spot spot; spot.at = at; spot.deep = deep - box.w; spot.edge = edge; spot.facing = facing; spot.hollow = wear.y; spot.exposed = wear.z; spot.p = float3(at, 0.); spot.height = 0.;
        uint4 v = stamps.Load4(to.x + 128);
        if (g.x & (BLOCKED | WORN)) {
            uint2 size = uint2(v.w & 65535, v.w >> 16); float2 f = (float2(at.x, -at.y)/(2.*box.xy) + .5)*float2(size) - .5, w = frac(f); int2 c = int2(floor(f));
            // Between two spots of the plane a slope gets deeper, and that mustn't count as something in the way.
            float lean = 3.*box.x/float(size.x)*min(4., sqrt(saturate(1. - facing*facing))/max(facing, .1)), open = 0.; float2 worn = 0.;
            [loop] for (uint j = 0; j < 4; j++) {
                uint2 e = uint2(j & 1, j >> 1), a = uint2(clamp(c + int2(e), 0, int2(size) - 1)), d = stamps.Load2(v.z + (a.y*size.x + a.x)*8);
                float share = (e.x ? w.x : 1. - w.x)*(e.y ? w.y : 1. - w.y), slack = lean + ((d.x >> 16) == (t & 65535) ? asfloat(to.y) : .008);
                if ((d.x & 65535) == 65535 || deep <= float(d.x & 65535)/65534.*box.z + slack) open += share;
                worn += share*float2(d.y & 255, d.y >> 8)/255.;
            }
            if (g.x & BLOCKED) rest *= open;
            spot.hollow = max(spot.hollow, worn.x); spot.exposed = max(spot.exposed, worn.y);
        }
        if (v.y > 0) {
            float3 sky = turnIn(t, float3(0,0,1)); spot.height = dot(q, float3(dot(x.xyz, sky), dot(y.xyz, sky), dot(z.xyz, sky)));
            rest *= amountAt(v.x, v.y, spot);
        }
        if (!(g.x & FRESH)) rest *= 1. - s.dust;
        k *= rest;

        // ---------- what it changes ----------
        if (c2.z != 0. && rest > .002) {
            // A groove with walls at 45 degrees and a flat bottom, or a ridge like it.
            float deepest = abs(c2.z), slope = saturate(.5 - edge/max(px, 1e-6))*saturate(.5 + (edge + deepest)/max(px, 1e-6))*saturate(deepest/max(px, 1e-6))*rest;
            float3 away = turnOut(t, right*out2.x + up*out2.y)*slope*sign(c2.z); s.n = normalize(s.n - away); s.film = normalize(s.film - away);
            if (c2.z > 0.) { float sunk = saturate(-edge/deepest)*rest; s.cavity *= 1. - .5*sunk; s.color *= 1. - .3*sunk; }
        }
        if (k <= .002) continue;
        float3 color = c0.rgb; float rough = c0.w, metal = c1.w;
        if (kind == 3) { float3 own = plate.rgb/max(plate.a, 1e-3); color = (sets & SETS_COLOR) ? own*color : own; sets |= SETS_COLOR; }
        if (kind == 4 || (sets & SETS_IMAGE)) {
            float4 r = asfloat(stamps.Load4(to.x + 112)), base = asfloat(stamps.Load4(to.x + 96)), f = float4(uv, 1., 1.);
            if (sets & SETS_IMAGE) { f = foldBy(float2(base.w, r.w), at); plate = markMap(base.xyz, f.xy); }
            float4 a = markMap(r.xyz, f.xy); color = plate.rgb; rough = clamp(a.z, .035, 1.); metal = a.w; sets |= SETS_COLOR | SETS_ROUGH | SETS_METAL;
            float3 bump = turnOut(t, a.x*f.z*right + a.y*f.w*up)*asfloat(stamps.Load(to.x + 156))*k*(1. - smoothstep(8., 36., dist/max(.001, sets & SETS_IMAGE ? base.w : 2.*box.x)));
            s.n = normalize(s.n + bump); s.film = normalize(s.film + bump*(1. - .85*s.coat));
        }
        if (sets & SETS_COLOR) { s.color = lerp(s.color, color, k); s.ink = lerp(s.ink, color, k); s.cover = lerp(s.cover, 1., k); s.aniso *= 1. - k; }
        if (sets & SETS_ROUGH) { s.rough = lerp(s.rough, rough, k); s.etch = lerp(s.etch, rough, k); }
        if (sets & SETS_METAL) s.metal = lerp(s.metal, metal, k);
        if (sets & SETS_WET) {
            float wet = saturate(c2.x); s.coat = lerp(s.coat, wet, k); s.film = normalize(lerp(s.film, turnOut(t, n)*sign(dot(turnOut(t, n), s.film)), .8*wet*k)); s.filmRough = lerp(s.filmRough, lerp(.22, .05, wet), k);
            s.f0 = lerp(s.f0, lerp(.04, .006, wet), k); s.color *= 1. - .35*wet*k*(1. - s.metal);
        }
        if (sets & SETS_GLOW) { s.ember = s.ember*(1. - k) + c1.rgb*k; s.layer = asuint(c2.w); }
        else if (sets & SETS_COLOR) s.ember *= 1. - k;
        if (k > .1) s.top = to.z;
        if (clicked) s.picked = max(s.picked, .45*k);
    }
}
bool isMarked(uint t) { return stamps.Load(t*8 + 4) > 0; }

/** `outward` is the way the mesh faces, whichever side it's seen from. */
Surface surface(uint t, float3 at, float3 n0, float3 face, float3 outward, float dist, float3 marks, Chart chart) {
    Material m = materials[things[t].material]; float3 p = toLocal(t, at);
    Surface s = baseSurface(t, m, p, at, n0, face, dist, marks);
    if (m.paint.x > 0. || m.d.w != 0. || m.normals.x > 0. || m.detail.x > 0. || any(m.weather.yzw != 0.)) detailed(s, t, m, p, at, n0, dist, marks, chart);
    if (m.groove.y > 0.) dialInk(s, m, p, turnIn(t, outward));
    if (isMarked(t)) stamped(s, t, p, turnIn(t, outward), marks, dist);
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
    float3 n = normalize(turnOut(h.thing, unpackNormal(a.n)*k.x + unpackNormal(b.n)*k.y + unpackNormal(c.n)*k.z)), outward = n;
    if (dot(q.face, rd) > 0.) q.face = -q.face;
    if (dot(n, q.face) < 0.) n = -n;
    Chart chart = (Chart)0; uint paper = things[h.thing].paper; if (paper > 0) chart = chartOf(i, paper, h.b);
    q.s = surface(h.thing, q.p, n, q.face, outward, dist, unpackMarks(a.n)*k.x + unpackMarks(b.n)*k.y + unpackMarks(c.n)*k.z, chart);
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
