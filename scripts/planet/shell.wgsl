struct Params {
  light: vec3f,
  size: f32,
  seed: f32,
  removal: f32,
  plateScale: f32,
  gap: f32,
  thickness: f32,
  stripes: f32,
  stripeWidth: f32,
  tiltX: f32,
  tiltZ: f32,
  grain: f32,
  lift: f32,
}

@group(0) @binding(0) var<uniform> params: Params;

const SCALE: f32 = 0.82;
const RED: vec3f = vec3f(0.86, 0.11, 0.09);
const RED_DARK: vec3f = vec3f(0.42, 0.03, 0.04);
const WALL: vec3f = vec3f(0.33, 0.02, 0.03);
const INSIDE: vec3f = vec3f(0.3, 0.02, 0.035);
const STRIPE: vec3f = vec3f(1.0, 0.42, 0.68);

fn pcg3(input: vec3u) -> vec3u {
  var v = input * 1664525u + 1013904223u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  v ^= v >> vec3u(16u);
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  return v;
}

fn rand3(c: vec3f) -> vec3f {
  let s = vec3i(c) + vec3i(i32(params.seed) * 7919, i32(params.seed) * 104729, 31337);
  return vec3f(pcg3(bitcast<vec3u>(s))) / 4294967295.0;
}

fn gnoise(p: vec3f) -> f32 {
  let i = floor(p);
  let f = p - i;
  let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  var corners: array<f32, 8>;
  for (var k = 0u; k < 8u; k++) {
    let o = vec3f(f32(k & 1u), f32((k >> 1u) & 1u), f32((k >> 2u) & 1u));
    let g = normalize(rand3(i + o) * 2.0 - 1.0);
    corners[k] = dot(g, f - o);
  }
  let x00 = mix(corners[0], corners[1], u.x);
  let x10 = mix(corners[2], corners[3], u.x);
  let x01 = mix(corners[4], corners[5], u.x);
  let x11 = mix(corners[6], corners[7], u.x);
  return mix(mix(x00, x10, u.y), mix(x01, x11, u.y), u.z);
}

fn fbm(p: vec3f, octaves: u32) -> f32 {
  var total = 0.0;
  var amp = 0.5;
  var q = p;
  for (var k = 0u; k < octaves; k++) {
    total += amp * gnoise(q);
    q = q * 2.03 + vec3f(17.1, 4.3, 9.7);
    amp *= 0.5;
  }
  return total;
}

fn hash2(p: vec2f) -> f32 {
  return f32(pcg3(vec3u(vec2u(p), u32(params.seed))).x) / 4294967295.0;
}

fn band(v: f32, steps: f32) -> f32 {
  return floor(v * steps + 0.5) / steps;
}

fn orient(n: vec3f) -> vec3f {
  let cz = cos(params.tiltZ);
  let sz = sin(params.tiltZ);
  let a = vec3f(n.x * cz - n.y * sz, n.x * sz + n.y * cz, n.z);
  let cx = cos(params.tiltX);
  let sx = sin(params.tiltX);
  return vec3f(a.x, a.y * cx - a.z * sx, a.y * sx + a.z * cx);
}

fn plates(p: vec3f) -> vec4f {
  let c = floor(p);
  var f1 = 1e9;
  var f2 = 1e9;
  var id = c;
  for (var z = -1; z <= 1; z++) {
    for (var y = -1; y <= 1; y++) {
      for (var x = -1; x <= 1; x++) {
        let cell = c + vec3f(f32(x), f32(y), f32(z));
        let dist = length(p - (cell + rand3(cell + vec3f(5.0, 9.0, 13.0)) * 0.8 + 0.1));
        if (dist < f1) {
          f2 = f1;
          f1 = dist;
          id = cell;
        } else if (dist < f2) {
          f2 = dist;
        }
      }
    }
  }
  return vec4f(id, f2 - f1);
}

fn craters(p: vec3f, density: f32) -> f32 {
  let c = floor(p);
  var h = 0.0;
  for (var z = -1; z <= 1; z++) {
    for (var y = -1; y <= 1; y++) {
      for (var x = -1; x <= 1; x++) {
        let cell = c + vec3f(f32(x), f32(y), f32(z));
        let r = rand3(cell + vec3f(911.0, 313.0, 577.0));
        if (r.x > density) {
          continue;
        }
        let point = cell + rand3(cell) * 0.7 + 0.15;
        let shell = length(p);
        if (abs(length(point) - shell) > 0.35) {
          continue;
        }
        let center = normalize(point) * shell;
        let radius = mix(0.16, 0.4, r.y * r.y);
        let d = length(p - center) / radius;
        if (d > 1.6) {
          continue;
        }
        let bowl = select(0.0, (d * d - 1.0), d < 1.0);
        let rim = exp(-pow((d - 1.0) / 0.2, 2.0)) * 0.35;
        h += (bowl + rim) * radius;
      }
    }
  }
  return h;
}

const SHARD: f32 = 4.0;

fn feature(cell: vec3f) -> vec3f {
  return cell + rand3(cell + vec3f(5.0, 9.0, 13.0)) * 0.8 + 0.1;
}

fn owner(point: vec3f) -> vec3f {
  return plates(normalize(point - 41.0) * params.plateScale + 41.0).xyz;
}

fn shards(p: vec3f) -> vec4f {
  let c = floor(p);
  var f1 = 1e9;
  var f2 = 1e9;
  var a = c;
  var b = c;
  for (var z = -1; z <= 1; z++) {
    for (var y = -1; y <= 1; y++) {
      for (var x = -1; x <= 1; x++) {
        let cell = c + vec3f(f32(x), f32(y), f32(z));
        let dist = length(p - feature(cell));
        if (dist < f1) {
          f2 = f1;
          b = a;
          f1 = dist;
          a = cell;
        } else if (dist < f2) {
          f2 = dist;
          b = cell;
        }
      }
    }
  }
  let ownA = owner(feature(a));
  let ownB = owner(feature(b));
  let edge = select(1.0, (f2 - f1) / SHARD, any(ownA != ownB));
  return vec4f(ownA, edge);
}

fn plateAt(pos: vec3f) -> vec2f {
  let d = orient(normalize(pos));
  let bend = vec3f(fbm(d * 6.0 + 11.0, 3u), fbm(d * 6.0 + 23.0, 3u), fbm(d * 6.0 + 37.0, 3u)) * 0.06;
  let cell = shards((d + bend) * SHARD + 41.0);
  let rnd = rand3(cell.xyz + vec3f(55.0, 21.0, 89.0));
  let keep = rnd.x > params.removal;
  return vec2f(select(-1.0, cell.w - params.gap, keep), (rnd.y * 2.0 - 1.0) * params.lift);
}

fn shell(pos: vec3f) -> f32 {
  return plateAt(pos).x;
}

fn solid(pos: vec3f, inner: f32) -> bool {
  let plate = plateAt(pos);
  let rad = length(pos);
  return plate.x > 0.0 && rad <= 1.0 + plate.y && rad >= inner + plate.y;
}

fn top(pos: vec3f, offset: f32, screen: vec2f) -> vec3f {
  let l = normalize(params.light);
  let n = normalize(pos);
  let m = shell(pos);
  let d = orient(n);
  let rim = step(0.01, m);
  let up = select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(n.y) > 0.95);
  let t1 = normalize(cross(n, up));
  let t2 = cross(n, t1);
  let e = 0.004;
  let h0 = craters(d * 4.5, 0.6);
  let h1 = craters(orient(normalize(n + t1 * e)) * 4.5, 0.6);
  let h2 = craters(orient(normalize(n + t2 * e)) * 4.5, 0.6);
  let grain = normalize(n + vec3f(fbm(d * 22.0 + 11.0, 3u), fbm(d * 22.0 + 23.0, 3u), 0.0) * 0.12);
  let rock = normalize(grain - (t1 * (h1 - h0) + t2 * (h2 - h0)) / e * 0.035);
  let diffuse = max(dot(rock, l), 0.0);
  let lit = band(diffuse, 3.0);
  var color = mix(RED_DARK, RED, 0.3 + 0.7 * lit) * mix(0.55, 1.0, rim);
  color *= 1.0 + offset * 4.0;
  let blotch = step(0.08, fbm(d * 2.2 + 70.0, 3u));
  color = mix(color, color * vec3f(1.2, 1.9, 1.8), blotch * 0.55);
  let projected = orient(normalize(vec3f(screen, sqrt(max(1.0 - dot(screen, screen), 0.0)))));
  let lat = asin(clamp(projected.y, -1.0, 1.0)) / 3.14159265 * params.stripes;
  let band = abs(fract(lat) - 0.5);
  let line = 1.0 - smoothstep(params.stripeWidth - 0.02, params.stripeWidth + 0.02, 0.5 - band);
  return mix(color, STRIPE * (0.75 + 0.35 * lit), line * 0.9);
}

const STEPS: i32 = 48;

fn wall(pos: vec3f) -> vec3f {
  let l = normalize(params.light);
  let dir = normalize(pos);
  let e = 0.003;
  let grad = vec3f(
    shell(pos + vec3f(e, 0.0, 0.0)) - shell(pos - vec3f(e, 0.0, 0.0)),
    shell(pos + vec3f(0.0, e, 0.0)) - shell(pos - vec3f(0.0, e, 0.0)),
    shell(pos + vec3f(0.0, 0.0, e)) - shell(pos - vec3f(0.0, 0.0, e)),
  );
  let n = normalize(-grad / max(length(grad), 1e-4) + dir * 0.2);
  let depth = band(clamp((1.0 - length(pos)) / params.thickness, 0.0, 1.0), 2.0);
  let diffuse = band(max(dot(n, l), 0.0), 2.0);
  return mix(WALL, RED * 0.85, diffuse) * mix(1.0, 0.5, depth);
}

@fragment
fn fs_main(@location(0) uv: vec2f) -> @location(0) vec4f {
  let p = (uv * 2.0 - 1.0) / SCALE;
  let rr = dot(p, p);
  let r = sqrt(rr);
  let frag = uv * params.size;
  let inner = 1.0 - params.thickness;
  let outerBound = 1.0 + params.lift;
  let innerBound = inner - params.lift;

  let zStart = sqrt(max(outerBound * outerBound - rr, 0.0));
  let zi = sqrt(max(innerBound * innerBound - rr, 0.0));
  let zEnd = select(0.0, zi, r < innerBound);

  var hit = false;
  var zHit = 0.0;
  var zPrev = zStart;
  for (var j = 1; j <= STEPS; j++) {
    if (!hit) {
      let z = mix(zStart, zEnd, f32(j) / f32(STEPS));
      if (solid(vec3f(p, z), inner)) {
        hit = true;
        zHit = z;
      } else {
        zPrev = z;
      }
    }
  }
  if (hit) {
    for (var k = 0; k < 8; k++) {
      let mid = 0.5 * (zPrev + zHit);
      if (solid(vec3f(p, mid), inner)) {
        zHit = mid;
      } else {
        zPrev = mid;
      }
    }
  }
  let hitPos = vec3f(p, zHit);

  var result = vec4f(0.0);
  if (hit) {
    let offset = plateAt(hitPos).y;
    let isTop = length(hitPos) > 1.0 + offset - 0.006;
    result = vec4f(select(wall(hitPos), top(hitPos, offset, p), isTop), 1.0);
  } else if (r < innerBound) {
    let shade = 0.6 + 0.4 * band(1.0 - zi / innerBound, 2.0);
    result = vec4f(INSIDE * shade, 1.0);
  }

  let noise = (hash2(frag) + hash2(frag + 1371.0) + hash2(frag + 2741.0) - 1.5) * params.grain;
  return vec4f(clamp(result.rgb + noise, vec3f(0.0), vec3f(1.0)), result.a);
}
