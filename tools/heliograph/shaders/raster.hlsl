// Wireframe and Grey box, drawn as plain triangles.
struct Vertex { float4 pos : SV_Position; float3 world : WORLD; float3 bary : BARY; float3 normal : NORMAL; float3 wear : WEAR; };
/** P.row is the object's first corner and P.n the object. Direct3D doesn't add a draw's start to SV_VertexID. */
Vertex place(uint i : SV_VertexID) {
    Corner vert = corners[tris.Load((P.row + i)*4)];
    float3 p = toWorld(P.n, vert.p), e = p - F.eye.xyz; uint c = i % 3; Vertex o;
    o.normal = unpackNormal(vert.n); o.wear = unpackMarks(vert.n);
    o.pos = float4(dot(e, F.right.xyz)/F.right.w, dot(e, F.up.xyz)/F.up.w, .05, dot(e, F.fwd.xyz)); o.world = p; o.bary = float3(c == 0, c == 1, c == 2); return o;
}
float4 draw(Vertex v) : SV_Target {
    float3 w = fwidth(v.bary), toEye = F.eye.xyz - v.world, flatN = normalize(cross(ddx(v.world), ddy(v.world))), fine = max(fwidth(v.world), 1e-5); float dist = length(toEye); bool chosen = P.n + 1 == F.chosen;
    float3 n = flatN*sign(dot(flatN, toEye)), g = abs(frac(v.world - .5 + n*.001) - .5)/fine + select(abs(n) > .9, 99., 0.);
    Surface s = (Surface)0;
    s.n = s.film = n; s.color = .52;
    if (isMarked(P.n)) stamped(s, P.n, toLocal(P.n, v.world), normalize(v.normal), v.wear, dist);
    float3 mark = s.ember + s.picked*float3(.5, .24, 0.);
    if (F.mode == WIREFRAME) {
        float3 a = v.bary/max(w, 1e-6); float edge = 1. - smoothstep(.4, 1.3, min(a.x, min(a.y, a.z))), crowd = saturate(top3(w)*2.2), ink = max(edge*(1. - crowd*.8), crowd*.28);
        if (ink < .05 && !s.top && !s.picked) discard;
        float3 wire = chosen ? float3(1., .62, .25) : lerp(float3(.52, .74, .86), float3(.20, .30, .38), smoothstep(5., 60., dist));
        return float4(wire*ink + (s.top ? .45*s.color : 0.) + mark, 1.);
    }
    n = s.n;
    float l = .42 + .30*n.z + .16*n.x - .12*n.y, grid = (1. - smoothstep(0., 1.2, min(g.x, min(g.y, g.z))))*(1. - smoothstep(12., 45., dist));
    float3 tint = chosen ? float3(1.25, .85, .5) : uint(materials[things[P.n].material].a.w) == WATER ? float3(.62, .80, .92) : 1.;
    return float4(pow(max(l, .08)*tint*(s.color/.52)*(1. - grid*.28), 1./1.5) + mark, 1.);
}
float4 corner(uint i : SV_VertexID) : SV_Position { return float4(float(i & 1)*4. - 1., float(i >> 1)*4. - 1., 0., 1.); }
float4 backdrop() : SV_Target { return F.mode == WIREFRAME ? float4(.035, .042, .05, 1.) : float4(.20, .22, .25, 1.); }

struct Preview { float4 pos : SV_Position; float3 world : WORLD; float3 normal : NORMAL; float2 uv : TEXCOORD; float3 wear : WEAR; };

Preview project(uint i : SV_VertexID) {
    uint index = tris.Load((P.row + i)*4);
    Corner v = corners[index];
    Preview o;
    o.world = toWorld(P.n, v.p);
    float3 e = o.world - F.eye.xyz;
    o.pos = float4(dot(e, F.right.xyz)/F.right.w, dot(e, F.up.xyz)/F.up.w, .05, dot(e, F.fwd.xyz));
    o.normal = turnOut(P.n, unpackNormal(v.n));
    o.wear = unpackMarks(v.n);
    uint paper = things[P.n].paper;
    o.uv = paper ? corners[index + paper].p.xy : v.p.xz;
    return o;
}

float4 displayLight(float3 lightValue) {
    float3 c = max(lightValue*F.keyColor.w, 0.);
    c = F.mode == CINEMATIC ? encode(film(c)) : pow(c/max(1., top3(c)), 1./2.2);
    if (F.greys) c = ((floor(clamp(bright(c), 0., .999)*5.) + .5)/5.).xxx;
    return float4(c, 1.);
}

float4 horizon(float4 pos : SV_Position) : SV_Target {
    float2 uv = pos.xy/F.shown*2. - 1.;
    float3 d = normalize(F.fwd.xyz + F.right.xyz*uv.x*F.right.w - F.up.xyz*uv.y*F.up.w);
    float3 c = lerp(F.horizon.rgb, F.zenith.rgb, sqrt(saturate(d.z)));
    if (F.panorama.x > 0.) {
        float2 at = float2(frac(.5 + atan2(d.x, d.y + 1e-9)/(2.*PI) - F.panorama.w), acos(clamp(d.z, -1., 1.))/PI);
        c = previewMap(F.panorama.xyz, at).rgb;
    }
    return displayLight(c*F.gain[0].rgb);
}

float4 shade(Preview v) : SV_Target {
    Thing t = things[P.n];
    Material m = materials[t.material];
    float3 delta = F.eye.xyz - v.world, eye = normalize(delta), n = normalize(v.normal), outward = n;
    if (dot(n, eye) < 0.) n = -n;
    float3 base = m.a.rgb;
    if (m.paint.x > 0.) {
        float3 axis = abs(turnIn(P.n, n));
        float2 uv = v.uv;
        if (!t.paper && m.mapping.z > 0.) {
            float3 p = toLocal(P.n, v.world);
            uint seed = scramble(t.seed);
            float3 roll = float3(uint3(seed, seed >> 10, seed >> 20) & 1023)/256.;
            p += (floor(roll) + frac(roll)*.5 - .25)*m.paint.w;
            uv = axis.z > max(axis.x, axis.y) ? p.xy : axis.x > axis.y ? p.yz : p.xz;
        }
        if (t.paper || m.mapping.z > 0. || axis.y > .85 || t.cutout) {
            float4 paint = previewMap(m.paint.xyz, fold(m, uv).xy);
            if (t.cutout && paint.a < .5) discard;
            base = paint.rgb;
        }
    }
    float3 ember = 0.;
    float picked = 0., cover = 0., polish = m.c.x, wet = m.c.w;
    if (isMarked(P.n) || m.groove.y > 0.) {
        reduced = true;
        Surface s = (Surface)0;
        s.color = base; s.n = s.film = n; s.metal = m.c.x; s.coat = wet; s.cavity = 1.;
        float3 local = toLocal(P.n, v.world), direction = turnIn(P.n, outward);
        if (m.groove.y > 0.) dialInk(s, m, local, direction);
        stamped(s, P.n, local, direction, v.wear, length(delta));
        base = s.color; n = s.n; polish = s.metal; cover = s.cover; picked = s.picked; wet = s.coat;
        ember = s.ember*F.gain[s.layer].rgb;
    }
    float3 c = base*2.6;
    if (F.mode != FULLBRIGHT) {
        float3 ambient = lerp(F.horizon.rgb*.35, F.zenith.rgb, n.z*.5 + .5)*.55 + F.ambient.rgb;
        float3 day = F.gain[0].rgb;
        c = base*day*(ambient + F.keyColor.rgb*saturate(dot(n, F.keyFrom.xyz)));
        float shine = max(polish, wet*.5);
        if (uint(m.a.w) == WATER || m.glow.w > 1.) shine = .8*(1. - cover);
        c += day*shine*lerp(F.horizon.rgb, F.zenith.rgb, saturate(reflect(-eye, n).z))*(.08 + .55*pow(1. - saturate(dot(n, eye)), 4.));
        [unroll] for (uint k = 0; k < 3; ++k) {
            uint j = (P.stride >> (k*10)) & 1023;
            if (j == 0) break;
            Lamp l = lamps[j - 1]; float3 d = l.at - v.world;
            c += F.gain[l.flags >> 1].rgb*l.color*base*(saturate(dot(n, normalize(d)))/max(.02, dot(d, d))/PI);
        }
        c = lerp(day*F.horizon.rgb*.9, c, exp(-thick(F.eye.xyz, -eye, length(delta))));
    }
    if (t.lamp) c += spread(P.n, n)*F.gain[layerOf(t.lamp - 1)].rgb*(1. - cover);
    c += ember + picked*float3(.5, .24, 0.);
    if (P.n + 1 == F.chosen) c += float3(.24, .10, .015);
    return displayLight(c);
}
