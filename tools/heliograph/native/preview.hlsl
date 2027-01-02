cbuffer Camera : register(b0) {
    float3 eye;
    float focal;
    float2 rightXY;
    float aspect;
    uint lampIndex;
    float3 forward;
    uint sphereCount;
};

struct Instance {
    float4 centerRough;
    float4 sizeMetal;
    float4 colorGlow;
};

StructuredBuffer<Instance> objects : register(t0);

struct Surface {
    float4 clip : SV_Position;
    float3 world : POSITION;
    float3 normal : NORMAL;
    nointerpolation float4 tint : COLOR;
    nointerpolation float2 finish : TEXCOORD;
};

Surface vertex(float3 p : POSITION, float3 normal : NORMAL,
               float4 centerRough : CENTER, float4 sizeMetal : SIZE, float4 colorGlow : TINT) {
    Surface s;
    s.world = p * sizeMetal.xyz + centerRough.xyz;
    s.normal = normal / sizeMetal.xyz;
    s.tint = colorGlow;
    s.finish = float2(centerRough.w, sizeMetal.w);
    float3 right = float3(rightXY, 0);
    float3 up = cross(right, forward);
    float3 offset = s.world - eye;
    float z = dot(offset, forward);
    s.clip = float4(dot(offset, right) * focal, dot(offset, up) * focal * aspect, z - 0.02, z);
    return s;
}

float softbox(float3 p, float3 ray, float rough, Instance lamp) {
    float h = lamp.centerRough.z - p.z;
    float value = 0.0;
    if (ray.z > 0.001 && h > 0.0) {
        float2 offset = abs(p.xy + ray.xy * h / ray.z - lamp.centerRough.xy);
        float2 radius = lamp.sizeMetal.xy * 0.5;
        float blur = 0.012 + rough * rough * h * 2.6;
        float2 edge = 1.0 - smoothstep(radius - blur, radius + blur, offset);
        value = edge.x * edge.y * radius.y / (radius.y + blur);
    }
    return value;
}

float3 studio(float3 ray, float rough) {
    float width = 0.03 + rough * rough;
    float sky = smoothstep(-width, width, ray.z);
    float left = smoothstep(0.92 - width, 0.97 + width, dot(ray, normalize(float3(-1, -0.4, 0.18))));
    float rim = smoothstep(0.95 - width, 0.99 + width, dot(ray, normalize(float3(1, 0.4, 0.55))));
    float3 ambient = lerp(float3(0.042, 0.036, 0.032), float3(0.14, 0.19, 0.26), sky);
    return ambient + (left * float3(0.55, 0.76, 1) + rim * float3(1, 0.62, 0.35)) / (0.28 + width);
}

float visibility(float3 p, float3 n, float3 light) {
    float amount = 1.0;
    for (uint i = 0; i < sphereCount; ++i) {
        Instance ball = objects[i];
        float3 delta = ball.centerRough.xyz - p;
        float radius = ball.sizeMetal.x * 0.5;
        float dist2 = max(0.0001, dot(delta, delta));
        float facing = saturate(dot(delta, n) * rsqrt(dist2));
        float projected = max(0, dot(delta, light));
        float penumbra = 0.04 + 0.32 * projected;
        float gap = length(delta - projected * light) - radius;
        float shade = 1.0 - smoothstep(-penumbra, penumbra, gap);
        amount *= 1.0 - facing * saturate(radius * radius / dist2 * 0.84 + shade * 0.46);
    }
    return amount;
}

float3 film(float3 rgb) {
    float3 mapped = (rgb * (2.51 * rgb + 0.03)) / (rgb * (2.43 * rgb + 0.59) + 0.14);
    return pow(saturate(mapped), 1.0 / 2.2);
}

float4 pixel(Surface s) : SV_Target {
    if (s.tint.a > 0) return float4(film(s.tint.rgb * s.tint.a), 1);
    Instance lamp = objects[lampIndex];
    float3 radiance = lamp.colorGlow.rgb * lamp.colorGlow.a;
    float3 toward = lamp.centerRough.xyz - s.world;
    float3 l = normalize(toward);
    float3 n = normalize(s.normal);
    float3 v = normalize(eye - s.world);
    float3 reflection = reflect(-v, n);
    float rough = s.finish.x;
    float metal = s.finish.y;
    float3 albedo = s.tint.rgb;
    float3 f0 = lerp(0.04, albedo, metal);
    float3 fresnel = f0 + (1.0 - f0) * pow(1.0 - saturate(dot(v, n)), 5.0);
    float3 indirect = studio(n, 0.95) * 0.58;
    float area = lamp.sizeMetal.x * lamp.sizeMetal.y;
    float direct = saturate(dot(n, l)) * saturate(l.z) * area / (3.14159 * dot(toward, toward) + area);
    float3 diffuse = albedo * (1.0 - metal) * (indirect + direct * radiance);
    float3 specular = studio(reflection, rough) + radiance * softbox(s.world, reflection, rough, lamp);
    float3 rgb = diffuse * (1.0 - fresnel) + specular * fresnel * (1.0 - 0.5 * rough);
    return float4(film(rgb * visibility(s.world, n, l)), 1);
}
