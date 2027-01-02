// The 1997 renderer: hard shadows, a flat fill light, perfect mirrors, and a painted glow around each lamp.
float3 fogColor() { return F.horizon.rgb*.9; }
/** Its lamps sit inside the things that glow, so those cast no shadow. world.c leaves them out of mask 1. */
bool unblocked(float3 o, float3 d, float end) { return end <= 1e-5 || cast<RAY_FLAG_ACCEPT_FIRST_HIT_AND_END_SEARCH>(o, d, end, 1).thing == NONE; }
void classicSurface(Point q, float3 v, float3 th, uint thing) {
    Surface s = q.s; float3 c = s.color*F.ambient.rgb*(.75 + .25*s.n.z), start = q.p + q.face*.004;
    if (things[thing].lamp > 0) add(layerOf(things[thing].lamp - 1), th*s.glow); else c += s.glow;
    float key = dot(s.n, F.keyFrom.xyz);
    if (key > 0.) { if (unblocked(start, F.keyFrom.xyz, 2000.)) c += F.keyColor.rgb*(s.color*key + .25*(1. - s.rough)*pow(max(dot(reflect(-v, s.n), F.keyFrom.xyz), 0.), 24.)); }
    [loop] for (uint i = 0; i < F.lamps; i++) {
        Lamp l = lamps[i]; float3 to = l.at - q.p; float d = length(to); float3 k = to/d; float nl = dot(s.n, k);
        if (nl <= 0. || l.color.r/(d*d) < 2e-4) continue;
        if (unblocked(start, k, d - (l.count > 0 ? .05 : l.r))) add(l.flags >> 1, th*l.color/(d*d)*(s.color/PI*nl + .10*(1.2 - s.rough)*pow(max(dot(reflect(-v, s.n), k), 0.), 30.)));
    }
    add(0, th*c);
}
void classicGlow(float3 ro, float3 rd, float end, float3 th) {
    [loop] for (uint i = 0; i < F.lamps; i++) {
        Lamp l = lamps[i]; float3 to = l.at - ro; float t = dot(to, rd); if ((l.flags & 1) > 0 || l.count > 0 || t < 0. || t > end + l.r) continue;
        float d = length(to - rd*t)/(t*F.right.w), core = l.r/(t*F.right.w); float3 tint = l.color/max(l.color.r, 1e-4);
        add(l.flags >> 1, th*tint*(.9*exp(-d*d/(.00006 + core*core*1.5)) + .22*exp(-d/.018) + .06*exp(-d/.07)));
    }
}
[numthreads(8, 8, 1)] void classic(uint3 id : SV_DispatchThreadID) {
    uint2 px = uint2(id.x, id.y + P.row); if (any(px >= F.size)) return;
    uint at = px.y*F.size.x + px.x; px.y += F.top;
    [unroll] for (uint g = 0; g < 8; g++) sum[g] = 0.;
    float3 ro = F.eye.xyz, rd = ray(px, frac(.5 + float(P.n)*float2(.7548777, .5698403))), th = 1.; float far = 0.;
    [loop] for (int b = 0; b < 3; b++) {
        Hit h = shoot(ro, rd, 6000.); float fog = exp(-thick(ro, rd, min(h.t, 3000.))); classicGlow(ro, rd, h.t, th);
        if (h.thing == NONE) { add(0, th*lerp(fogColor(), sky(rd), exp(-thick(ro, rd, 6000.)))); break; }
        far += h.t; Point q = look(ro, rd, h, far); add(0, th*fogColor()*(1. - fog)); th *= fog;
        float f = .03 + .97*pow(1. - max(dot(q.s.n, -rd), 0.), 5.), mirror = q.kind == WATER ? f : q.s.coat > .25 ? f*.85 : 0.;
        if (q.kind != WATER) classicSurface(q, -rd, th*(1. - mirror), h.thing); else add(0, th*(1. - mirror)*q.s.color);
        if (mirror < .015) break;
        th *= mirror; rd = reflect(rd, q.s.n); if (q.kind == WATER) rd = normalize(float3(rd.xy, abs(rd.z) + .0005)); ro = q.p + q.face*.004;
    }
    keep(at);
}
