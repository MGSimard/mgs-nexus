// Wireframe and Grey box, drawn as plain triangles.
struct Vertex { float4 pos : SV_Position; float3 world : WORLD; float3 bary : BARY; };
/** P.row is the object's first corner and P.n the object. Direct3D doesn't add a draw's start to SV_VertexID. */
Vertex place(uint i : SV_VertexID) {
    float3 p = toWorld(P.n, corners[tris.Load((P.row + i)*4)].p), e = p - F.eye.xyz; uint c = i % 3; Vertex o;
    o.pos = float4(dot(e, F.right.xyz)/F.right.w, dot(e, F.up.xyz)/F.up.w, .05, dot(e, F.fwd.xyz)); o.world = p; o.bary = float3(c == 0, c == 1, c == 2); return o;
}
float4 draw(Vertex v) : SV_Target {
    float3 w = fwidth(v.bary), toEye = F.eye.xyz - v.world, flatN = normalize(cross(ddx(v.world), ddy(v.world))), fine = max(fwidth(v.world), 1e-5); float dist = length(toEye); bool chosen = P.n + 1 == F.chosen;
    if (F.mode == WIREFRAME) {
        float3 a = v.bary/max(w, 1e-6); float edge = 1. - smoothstep(.4, 1.3, min(a.x, min(a.y, a.z))), crowd = saturate(top3(w)*2.2), ink = max(edge*(1. - crowd*.8), crowd*.28); if (ink < .05) discard;
        return float4((chosen ? float3(1., .62, .25) : lerp(float3(.52, .74, .86), float3(.20, .30, .38), smoothstep(5., 60., dist)))*ink, 1.);
    }
    float3 n = flatN*sign(dot(flatN, toEye)), g = abs(frac(v.world - .5 + n*.001) - .5)/fine + select(abs(n) > .9, 99., 0.);
    float l = .42 + .30*n.z + .16*n.x - .12*n.y, grid = (1. - smoothstep(0., 1.2, min(g.x, min(g.y, g.z))))*(1. - smoothstep(12., 45., dist));
    float3 tint = chosen ? float3(1.25, .85, .5) : uint(materials[things[P.n].material].a.w) == WATER ? float3(.62, .80, .92) : 1.;
    return float4(pow(max(l, .08)*tint*(1. - grid*.28), 1./1.5), 1.);
}
float4 corner(uint i : SV_VertexID) : SV_Position { return float4(float(i & 1)*4. - 1., float(i >> 1)*4. - 1., 0., 1.); }
float4 backdrop() : SV_Target { return F.mode == WIREFRAME ? float4(.035, .042, .05, 1.) : float4(.20, .22, .25, 1.); }
