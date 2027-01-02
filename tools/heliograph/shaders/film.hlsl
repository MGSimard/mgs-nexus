// Puts a picture on the screen: the light desk, bloom and glare, and the film.
uint2 whole() { return uint2(F.size.x, F.tall); }
uint2 haloSize() { return (whole() + 1)/2; }
/**
 * Every layer times its slider on the light desk, in one picture as large as the whole thing. A finished picture arrives in
 * bands, and light spreads from one to the next, so nothing after this can start before the last band is in.
 */
[numthreads(8, 8, 1)] void mix(uint3 id : SV_DispatchThreadID) {
    uint2 px = uint2(id.x, id.y + P.row); if (any(px >= F.size)) return;
    uint i = px.y*F.size.x + px.x; float3 c = 0.;
    if (F.mode == CINEMATIC) { [unroll] for (uint g = 0; g < LAYERS; g++) c += unpack(from[layerAt(i, g)]).rgb*F.gain[g].rgb; }
    else if (F.mode == CLASSIC) { [unroll] for (uint g = 0; g < LAYERS; g++) c += light[layerAt(i, g)].rgb*F.gain[g].rgb/float(P.n); }
    else c = light[layerAt(i, 0)].rgb/float(P.n);
    into[i + F.top*F.size.x] = pack(c*F.keyColor.w, 0.);
}

// ---------- light that spreads in the lens ----------
[numthreads(8, 8, 1)] void highlights(uint3 id : SV_DispatchThreadID) {
    uint2 size = haloSize(), all = whole(); if (any(id.xy >= size)) return;
    float3 s = 0.;
    [unroll] for (uint i = 0; i < 4; i++) {
        uint2 q = min(2*id.xy + uint2(i & 1, i >> 1), all - 1); float3 c = unpack(from[q.y*all.x + q.x]).rgb; float peak = top3(c);
        s += c*(max(0., min(peak, 64.) - .72)/max(peak, .001));
    }
    into[id.y*size.x + id.x] = pack(s*.25, 0.);
}
/** P.stride is 0 for across and 1 for down. */
[numthreads(8, 8, 1)] void blur(uint3 id : SV_DispatchThreadID) {
    int2 size = int2(haloSize()), axis = P.stride == 0 ? int2(1, 0) : int2(0, 1); if (any(int2(id.xy) >= size)) return;
    float3 s = 0.; float weight = 0.; int radius = clamp(int(float(F.size.x)*.009), 4, 32);
    [loop] for (int i = -radius; i <= radius; i++) {
        float x = float(i)/float(radius), w = exp(-23.*x*x) + .16*exp(-3.*x*x); int2 q = clamp(int2(id.xy) + i*axis, 0, size - 1);
        s += w*unpack(from[q.y*size.x + q.x]).rgb; weight += w;
    }
    into[id.y*size.x + id.x] = pack(s/weight, 0.);
}
float3 halo(int2 p) { int2 size = int2(haloSize()), q = clamp(p, 0, size - 1); return unpack(into[q.y*size.x + q.x]).rgb; }
float3 spreadLight(float2 uv) {
    if (F.bloom <= 0. && F.glare <= 0.) return 0.;
    float2 all = float2(whole()), p = uv*all*.5 - .5, f = frac(p); int2 q = int2(floor(p));
    float3 c = F.bloom*lerp(lerp(halo(q), halo(q + int2(1,0)), f.x), lerp(halo(q + int2(0,1)), halo(q + int2(1,1)), f.x), f.y);
    if (F.glare > 0.) {
        float3 rays = 0.; float total = 0.;
        [loop] for (int i = 1; i <= 12; i++) {
            float w = 1./float(i + 1); int d = max(1, int(float(i*i)*all.x*.00021)); int2 x = int2(d, 0), y = int2(0, d);
            rays += w*(halo(q + x) + halo(q - x) + halo(q + y) + halo(q - y)); total += 4.*w;
        }
        c += F.glare*rays/total;
    }
    return c;
}

// ---------- film ----------
float4 corner(uint i : SV_VertexID) : SV_Position { return float4(float(i & 1)*4. - 1., float(i >> 1)*4. - 1., 0., 1.); }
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
float3 mixed(uint2 q) { return unpack(from[q.y*F.size.x + q.x]).rgb; }
float3 smoothly(float2 uv) {
    float2 all = float2(whole()), g = uv*all - .5, i = floor(g), f = g - i; float3 c = 0.;
    [unroll] for (uint k = 0; k < 4; k++) { float2 o = float2(k & 1, k >> 1), w = lerp(1. - f, f, o); c += mixed(uint2(clamp(i + o, 0., all - 1.)))*w.x*w.y; }
    return c;
}
float bayer(uint2 q) { uint x = q.x ^ q.y; return float(((x & 1) << 5) | ((q.y & 1) << 4) | ((x & 2) << 2) | ((q.y & 2) << 1) | ((x & 4) >> 1) | ((q.y & 4) >> 2))/64. - .5; }
/** 256 colours, picked for this picture, with a dither pattern for the ones in between. */
float3 indexed(float3 c, uint2 q) {
    c += bayer(q)*.055; float best = 9.; float3 o = c;
    [loop] for (uint i = 0; i < 256; i++) { float3 d = palette[i].rgb - c; float e = dot(d*d, float3(.3, .55, .15)); if (e < best) { best = e; o = palette[i].rgb; } }
    return o;
}
float3 plain(float3 c) { return pow(max(c/max(1., top3(c)), 0.), 1./2.2); }
float3 developed(float2 p) {
    float2 uv = p/F.shown;
    if (F.mode != CINEMATIC) { if (!F.old) return plain(smoothly(uv)); uint2 q = uint2(uv*float2(whole())); return indexed(plain(mixed(q)), q); }
    float3 glow = spreadLight(uv), c = 0.;
    if (F.fine <= 1) return encode(film(smoothly(uv) + glow));
    // A picture traced finer than it's shown goes through the film first and is averaged after. The other way round, one bright point turns a whole edge jagged.
    uint2 o = uint2(p)*F.fine; [loop] for (uint i = 0; i < F.fine*F.fine; i++) c += film(mixed(o + uint2(i % F.fine, i/F.fine)) + glow);
    return encode(c/float(F.fine*F.fine));
}
float grain(float2 p) { return frac(52.9829189*frac(dot(p, float2(.06711056, .00583715)))); }
float4 develop(float4 at : SV_Position) : SV_Target {
    float2 p = at.xy; float edge = p.x - F.split*F.shown.x;
    if (F.split > 0. && abs(edge) < 1.) return 1.;
    if (F.split > 0. && edge < 0.) { uint v = pinned.Load(uint(p.y)*F.pitch + uint(p.x)*4); return float4(float3((v >> 16) & 255, (v >> 8) & 255, v & 255)/255., 1.); }
    float3 c = developed(p);
    // Five greys, evenly spaced to the eye, show whether a picture still reads without its detail and colour.
    if (F.greys) return float4(((floor(clamp(bright(c), 0., .999)*5.) + .5)/5.).xxx, 1.);
    if (F.old && F.mode == CLASSIC) return float4(c, 1.);
    // Under one step of an 8-bit colour, and different for each of the three, so fog fades without bands.
    float3 d = (float3(grain(p), grain(p.yx + 71.), grain(p + 113.)) + float3(grain(p.yx + 37.), grain(p + 59.), grain(p.yx + 151.)) - 1.)/255.;
    return float4(c + d, 1.);
}
