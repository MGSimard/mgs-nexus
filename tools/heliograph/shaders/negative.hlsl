// Turns traced light into a clean negative: the average light of every layer, with the grain taken out.
// Each layer is cleaned alone, so the light desk can mix them afterwards. A pixel only borrows from neighbours that look like
// the same surface and whose light differs by less than the noise explains. With more samples it borrows less, so detail is never
// smeared in a finished picture (edge-avoiding a-trous filter guided by variance, as in SVGF).
// It cleans every layer in the same pass, because they share the surface tests and those cost the most to read.
uint spot(int2 p) { uint2 q = uint2(clamp(p, int2(0,0), int2(F.size) - 1)); return q.y*F.size.x + q.x; }

/** The average, and how far off that average probably is. */
[numthreads(8, 8, 1)] void begin(uint3 id : SV_DispatchThreadID) {
    int2 p = int2(id.x, id.y + P.row); if (any(uint2(p) >= F.size)) return; float n = float(P.n);
    [unroll] for (uint g = 0; g < LAYERS; g++) if (g < F.layers) {
        uint i0 = layerAt(spot(p), g); float4 v = light[i0]/n; float m = bright(v.rgb), off = max(v.w - m*m, 0.)/max(n - 1., 1.);
        // The first few samples can't tell how noisy they are. The neighbours can.
        if (P.n < 8) {
            float s = 0., s2 = 0.;
            [loop] for (int j = -2; j <= 2; j++) [loop] for (int i = -2; i <= 2; i++) { float l = bright(light[layerAt(spot(p + int2(i, j)), g)].rgb)/n; s += l; s2 += l*l; }
            s /= 25.; off = max(off, max(s2/25. - s*s, 0.));
        }
        into[i0] = pack(v.rgb, off);
    }
}
/** One pass over neighbours `stride` pixels apart. Five passes, each twice as wide, reach 62 pixels away. */
[numthreads(8, 8, 1)] void sweep(uint3 id : SV_DispatchThreadID) {
    int2 p = int2(id.x, id.y + P.row); if (any(uint2(p) >= F.size)) return;
    uint i0 = spot(p), g; float n = float(P.n);
    float4 color = light[guideAt(i0, 0)]/n, guide = light[guideAt(i0, 1)]/n;
    // How fast the distance changes from pixel to pixel, so a floor seen from low down isn't taken for a hundred steps.
    float2 slope = float2(light[guideAt(spot(p + int2(1, 0)), 1)].w - light[guideAt(spot(p - int2(1, 0)), 1)].w, light[guideAt(spot(p + int2(0, 1)), 1)].w - light[guideAt(spot(p - int2(0, 1)), 1)].w)*.5/n;
    float here[LAYERS], soft[LAYERS], all[LAYERS]; float4 sums[LAYERS];
    [unroll] for (g = 0; g < LAYERS; g++) if (g < F.layers) {
        float4 c = unpack(from[layerAt(i0, g)]); float grain = 0.;
        [unroll] for (int j = -1; j <= 1; j++) [unroll] for (int i = -1; i <= 1; i++) grain += unpack(from[layerAt(spot(p + int2(i, j)), g)]).w*float((2 - abs(i))*(2 - abs(j)))/16.;
        here[g] = bright(c.rgb); soft[g] = 1./(3.2*sqrt(grain) + 1e-5); all[g] = .140625; sums[g] = float4(c.rgb*.140625, c.w*.140625*.140625);
    }
    [loop] for (int y = -2; y <= 2; y++) [loop] for (int x = -2; x <= 2; x++) {
        int2 q = p + int2(x, y)*int(P.stride); if ((x == 0 && y == 0) || any(q < 0) || any(q >= int2(F.size))) continue;
        uint k = spot(q); float4 e = light[guideAt(k, 1)]/n, dc = light[guideAt(k, 0)]/n - color; float3 dn = e.xyz - guide.xyz;
        float dz = abs(e.w - guide.w)/(abs(dot(slope, float2(int2(x, y)*int(P.stride)))) + .01);
        float kernel = (x == 0 ? .375 : abs(x) == 1 ? .25 : .0625)*(y == 0 ? .375 : abs(y) == 1 ? .25 : .0625);
        // `w` of the colour is how much lamp the camera sees here. The rim of a lamp looks like noise, and only this tells them apart.
        float same = kernel*exp(-dot(dc.rgb, dc.rgb)/.0004 - abs(dc.w)/.05 - dot(dn, dn)/.06 - dz); if (same < 1e-6) continue;
        [unroll] for (g = 0; g < LAYERS; g++) if (g < F.layers) { float4 d = unpack(from[layerAt(k, g)]); float w = same*exp(-abs(bright(d.rgb) - here[g])*soft[g]); sums[g] += float4(d.rgb*w, d.w*w*w); all[g] += w; }
    }
    [unroll] for (g = 0; g < LAYERS; g++) if (g < F.layers) into[layerAt(i0, g)] = pack(sums[g].rgb/all[g], sums[g].w/(all[g]*all[g]));
}
/**
 * Gives back what the sweeps took too much of. Where the cleaned light differs from the samples by more than their noise
 * explains, the difference is real detail, and that share of it returns. So with more samples this ends at the plain average.
 */
[numthreads(8, 8, 1)] void restore(uint3 id : SV_DispatchThreadID) {
    int2 p = int2(id.x, id.y + P.row); if (any(uint2(p) >= F.size)) return; uint i0 = spot(p); float n = float(P.n);
    [unroll] for (uint g = 0; g < LAYERS; g++) if (g < F.layers) {
        float3 c = unpack(from[layerAt(i0, g)]).rgb; float off = 0., apart = 0., share = 0.;
        if (P.n >= 8) {
            [loop] for (int j = -2; j <= 2; j++) [loop] for (int i = -2; i <= 2; i++) { uint k = layerAt(spot(p + int2(i, j)), g); float4 v = light[k]/n; float m = bright(v.rgb), d = m - bright(unpack(from[k]).rgb); off += max(v.w - m*m, 0.)/(n - 1.); apart += d*d; }
            share = saturate(1. - 1.2*off/(apart + 1e-12));
        }
        into[layerAt(i0, g)] = pack(max(c + (light[layerAt(i0, g)].rgb/n - c)*share, 0.), 0.);
    }
}
