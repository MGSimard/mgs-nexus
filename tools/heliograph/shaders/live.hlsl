// Textured, which is quick lighting without shadows, and Fullbright.
// Only Textured approximates ambient light. Cinematic already traces the missing directions.
float ambientVisibility(float3 p, float3 n) {
    if (F.ambient.w <= 0.) return 1.;
    float i = float(P.n), r = sqrt((i + .5)/8.), phi = 2.*PI*frac(i*.618034 + hash(int3(floor(p*320.))));
    Hit h = block(p + n*.001, mul(float3(r*cos(phi), r*sin(phi), sqrt(max(0., 1. - r*r))), basis(n)), F.ambient.w);
    return .22 + .78*smoothstep(0., F.ambient.w, h.t);
}
float3 lit(uint t, float3 p, Surface s, float3 view, float dist) {
    Material m = materials[things[t].material]; uint lamp = things[t].lamp; bool mapped = m.paint.x > 0. || s.top > 0;
    float3 glow = s.glow*(1. - s.cover)*(lamp > 0 ? F.gain[layerOf(lamp - 1)].rgb : 1.) + s.ember*F.gain[s.layer].rgb, day = F.gain[0].rgb; bool chosen = t + 1 == F.chosen;
    if (F.mode == FULLBRIGHT) return s.color*2.6 + glow + (chosen ? float3(.25, .12, 0.) : 0.) + s.picked*float3(.5, .24, 0.);
    float3 ambient = F.panorama.x > 0. ? sky(s.n)*.55 : lerp(F.horizon.rgb*.35, F.zenith.rgb, s.n.z*.5 + .5)*.55 + F.ambient.rgb;
    float metal = mapped ? s.metal : 0., cavity = F.ambient.w > 0. ? s.cavity : 1.;
    float3 diffuse = s.color*(1. - metal), spec = lerp(.04, s.color, metal), n = mapped ? normalize(lerp(s.n, s.film, s.coat)) : s.n;
    float3 c = diffuse*day*ambient*ambientVisibility(p, s.n)*cavity + diffuse*day*F.keyColor.rgb*max(dot(s.n, F.keyFrom.xyz), 0.) + glow;
    if (mapped) {
        c += day*lerp(sky(reflect(-view, n)), ambient, s.rough)*spec*cavity;
        c += day*F.keyColor.rgb*spec*pow(max(dot(n, normalize(F.keyFrom.xyz + view)), 0.), 2./pow(max(s.rough, .06), 2.));
    }
    [loop] for (uint i = 0; i < F.lamps; i++) {
        Lamp l = lamps[i]; float3 to = l.at - p; float d2 = dot(to, to); float3 k = to/sqrt(d2);
        c += F.gain[l.flags >> 1].rgb*l.color/max(d2, .02)*(diffuse/PI*max(dot(s.n, k), 0.) + spec*pow(max(dot(n, normalize(k + view)), 0.), 2./pow(max(s.rough, .1), 2.)));
    }
    float shine = uint(m.a.w) == WATER ? 1. - s.cover : s.coat*.5;
    if (shine > 0.) { float f = .02 + .98*pow(1. - max(dot(s.n, view), 0.), 5.); float3 r = reflect(-view, s.n); c = lerp(c, day*sky(float3(r.xy, abs(r.z))), f*shine); }
    return lerp(c, day*F.horizon.rgb*.9, 1. - exp(-thick(F.eye.xyz, -view, dist))) + (chosen ? float3(.10, .05, 0.) : 0.) + s.picked*float3(.30, .15, 0.);
}
float3 behind(float3 d) {
    float3 c = sky(d)*F.gain[0].rgb; return F.mode == FULLBRIGHT ? c : lerp(F.gain[0].rgb*F.horizon.rgb*.9, c, exp(-thick(F.eye.xyz, d, 6000.)));
}
[numthreads(8, 8, 1)] void live(uint3 id : SV_DispatchThreadID) {
    uint2 px = uint2(id.x, id.y + P.row); if (any(px >= F.size)) return;
    uint at = px.y*F.size.x + px.x; px.y += F.top;
    float3 rd = ray(px, frac(.5 + float(P.n)*float2(.7548777, .5698403))), c; Hit h = shoot(F.eye.xyz, rd, 6000.);
    if (h.thing == NONE) c = behind(rd);
    else { Point q = look(F.eye.xyz, rd, h, h.t); c = lit(h.thing, q.p, q.s, -rd, h.t); }
    // Smoothed one picture at a time, so an edge beside a lamp comes out even.
    store(layerAt(at, 0), float4(min(c, 1.2/F.keyColor.w), 1.));
}
/** Pick in win/native.h. P.row and P.n are the column and row. */
[numthreads(1, 1, 1)] void seen() {
    float3 rd = ray(uint2(P.row, P.n), .5); Hit h = shoot(F.eye.xyz, rd, 6000.);
    into[0] = uint2(h.thing, 0); if (h.thing == NONE) return;
    Point q = look(F.eye.xyz, rd, h, h.t);
    into[0] = uint2(h.thing, q.s.top); into[1] = asuint(q.p.xy);
    into[2] = asuint(float2(q.p.z, q.face.x)); into[3] = asuint(q.face.yz);
}
