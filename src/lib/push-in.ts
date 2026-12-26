export interface View {
  capture: number;
  /** How far into the picture the reader has walked: 0 is the whole capture, 1 is its far end, below 0 is still outside. */
  walked: number;
}

interface Loaded {
  picture: WebGLTexture;
  depth: WebGLTexture | null;
  width: number;
  ratio: number;
}

const VERTEX = `#version 300 es
in vec2 corner;
out vec2 at;
void main() {
  at = vec2(corner.x, 1. - corner.y);
  gl_Position = vec4(corner * 2. - 1., 0., 1.);
}`;

// The depth map says how near each pixel is, from 0 to 1. Walking in scales near pixels up more than far ones. For
// each pixel on screen this looks from near to far for the first surface that lands there, so near things keep
// covering what is behind them. A capture without a map comes closer all at once.
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D pictures[2];
uniform sampler2D depths[2];
uniform vec2 boxes[2];
uniform vec2 walked;
uniform vec2 solid;
uniform vec2 mipmaps;
uniform vec2 pixel;
uniform float turn;
in vec2 at;
out vec4 color;

const float FAR = .08;
const float NEAR = .36;
const float FLAT = .12;

vec2 inBox(vec2 box) {
  return (at - .5) / box + .5;
}

vec2 spotAt(vec2 ray, float walk, float level) {
  return ray * (1. - walk * (FAR + NEAR * level)) + .5;
}

vec2 look(sampler2D depth, vec2 point, float walk, float solid) {
  if (walk == 0.) return point;
  vec2 ray = point - .5;
  if (solid == 0.) return ray * (1. - max(walk, 0.) * FLAT) + .5;
  // The further the search moves across the picture, the more steps it takes. With too few it jumps over the corners of
  // things, and their edges come out as stairs.
  vec2 across = ray * walk * NEAR * vec2(textureSize(depth, 0));
  int steps = int(clamp(max(abs(across.x), abs(across.y)) / 4., 8., 48.));
  float over = 1.;
  float under = 0.;
  for (int i = 1; i <= steps; i++) {
    under = 1. - float(i) / float(steps);
    if (textureLod(depth, spotAt(ray, walk, under), 0.).r >= under) break;
    over = under;
  }
  for (int i = 0; i < 5; i++) {
    float middle = (over + under) / 2.;
    if (textureLod(depth, spotAt(ray, walk, middle), 0.).r >= middle) under = middle;
    else over = middle;
  }
  return spotAt(ray, walk, under);
}

// The page works out which mipmap to use. A phone's graphics chip can't: next to a pixel whose search took another number
// of steps it picks the smallest one, and lines in the picture's average colour run through the picture.
vec3 pictureAt(sampler2D picture, vec2 spot, float mipmap) {
  return textureLod(picture, spot, mipmap).rgb;
}

// The capture inside its own box, with the hairline every image on a dark surface gets. Around it the canvas is
// see-through.
vec4 framed(vec3 capture, vec2 point, vec2 box) {
  vec2 edge = min(point, 1. - point) * box / pixel;
  float nearest = min(edge.x, edge.y);
  return vec4(mix(capture, vec3(1.), nearest < 1. ? .1 : 0.), 1.) * step(0., nearest);
}

void main() {
  vec2 point = inBox(boxes[0]);
  vec2 spot = look(depths[0], point, walked[0], solid[0]);
  color = framed(pictureAt(pictures[0], spot, mipmaps[0]), point, boxes[0]);
  if (turn <= 0.) return;
  // The next room opens at the far end of this one and spreads towards the reader. A flat picture has no far end, so
  // there it opens in the middle.
  float near = solid[0] > 0. ? textureLod(depths[0], spot, 0.).r : length(point - .5) * 1.41;
  float soft = solid[0] > 0. ? .18 : .3;
  float gone = turn * (1. + 2. * soft) - soft;
  float next = 1. - smoothstep(gone - soft, gone + soft, near);
  point = inBox(boxes[1]);
  spot = look(depths[1], point, walked[1], solid[1]);
  color = mix(color, framed(pictureAt(pictures[1], spot, mipmaps[1]), point, boxes[1]), next);
}`;

const program = (gl: WebGL2RenderingContext) => {
  const linked = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(linked, shader);
  }
  gl.linkProgram(linked);
  return gl.getProgramParameter(linked, gl.LINK_STATUS) ? linked : undefined;
};

const RAW = { colorSpaceConversion: "none", premultiplyAlpha: "none" } as const;

/**
 * Draws captures on a canvas so that the reader can walk into them. A capture keeps its place in the middle of the
 * frame, and what it shows comes closer inside its edges. Returns undefined without WebGL 2.
 */
export const pushIn = (canvas: HTMLCanvasElement, images: HTMLImageElement[], onLoad: () => void, most: number) => {
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false, powerPreference: "low-power" });
  const linked = gl && program(gl);
  if (!gl || !linked) return undefined;

  gl.useProgram(linked);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(linked, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(linked, name);
  gl.uniform1iv(at("pictures"), [0, 1]);
  gl.uniform1iv(at("depths"), [2, 3]);
  const places = {
    boxes: at("boxes"),
    walked: at("walked"),
    solid: at("solid"),
    mipmaps: at("mipmaps"),
    pixel: at("pixel"),
    turn: at("turn"),
  };

  const upload = (bitmap: ImageBitmap) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    bitmap.close();
    return texture;
  };

  // Unpacked, but not on the graphics card yet. Moving a picture there takes long enough to drop a frame.
  const waiting = new Map<number, [picture: ImageBitmap, depth: ImageBitmap | null]>();
  const loaded = new Map<number, Loaded>();
  const failed = new Set<number>();
  let wanted: number[] = [];
  let loading = false;

  // From a file the browser unpacks a picture in the background. From an <img> it stops the page to do it, and a walk
  // that is under way stutters.
  const unpack = async (file: string) => {
    const response = await fetch(file, { cache: "force-cache" });
    return createImageBitmap(await response.blob(), RAW);
  };

  const load = async (capture: number) => {
    const image = images[capture]!;
    image.loading = "eager";
    if (!image.complete || !image.currentSrc)
      await new Promise((done, fail) => {
        image.addEventListener("load", done, { once: true });
        image.addEventListener("error", fail, { once: true });
      });
    const map = image.dataset.depth;
    waiting.set(capture, await Promise.all([unpack(image.currentSrc), map ? unpack(map) : null]));
  };

  const open = (capture: number) => {
    const bitmaps = waiting.get(capture);
    if (bitmaps) {
      const [picture, depth] = bitmaps;
      waiting.delete(capture);
      // Read before the upload, which empties the bitmap.
      const { width, height } = picture;
      const ratio = width / height;
      loaded.set(capture, { picture: upload(picture), depth: depth && upload(depth), width, ratio });
    }
    return loaded.get(capture);
  };

  /** True once a capture can be drawn, or never will be. */
  const ready = (capture: number) => loaded.has(capture) || waiting.has(capture) || failed.has(capture);

  // One at a time, and always the nearest first, so a fast scroll through the page doesn't download every capture.
  const catchUp = async () => {
    if (loading) return;
    loading = true;
    for (;;) {
      const next = wanted.find((capture) => !ready(capture));
      if (next === undefined) break;
      await load(next).catch(() => failed.add(next));
      onLoad();
    }
    loading = false;
  };

  const tidy = () => {
    for (const [capture, { picture, depth }] of loaded) {
      if (loaded.size <= 6) break;
      if (wanted.includes(capture)) continue;
      gl.deleteTexture(picture);
      gl.deleteTexture(depth);
      loaded.delete(capture);
    }
    for (const [capture, bitmaps] of waiting) {
      if (wanted.includes(capture)) continue;
      for (const bitmap of bitmaps) bitmap?.close();
      waiting.delete(capture);
    }
  };

  let density = 1;
  const fit = () => {
    const { clientWidth, clientHeight } = canvas;
    density = Math.min(devicePixelRatio, 2, Math.sqrt(most / (clientWidth * clientHeight || 1)));
    canvas.width = Math.round(clientWidth * density);
    canvas.height = Math.round(clientHeight * density);
  };

  /** Returns false when the first capture isn't ready to be drawn. */
  const draw = (from: View, to: View | undefined, turn: number) => {
    const first = open(from.capture);
    if (!first || gl.isContextLost()) return false;
    const second = (to && turn > 0 && open(to.capture)) || first;
    const pair = [first, second] as const;
    const shape = canvas.width / canvas.height;
    const boxes = pair.flatMap(({ ratio }) => [Math.min(1, ratio / shape), Math.min(1, shape / ratio)]);
    pair.forEach(({ picture, depth }, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, picture);
      gl.activeTexture(gl.TEXTURE2 + i);
      gl.bindTexture(gl.TEXTURE_2D, depth ?? picture);
    });
    gl.uniform2fv(places.boxes, boxes);
    const mipmaps = pair.map(({ width }, i) => Math.log2(width / (canvas.width * boxes[i * 2]!)));
    gl.uniform2fv(places.mipmaps, mipmaps);
    gl.uniform2f(places.walked, from.walked, to?.walked ?? 0);
    gl.uniform2f(places.solid, first.depth ? 1 : 0, second.depth ? 1 : 0);
    gl.uniform2f(places.pixel, density / canvas.width, density / canvas.height);
    gl.uniform1f(places.turn, second === first ? 0 : turn);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  };

  return {
    fit,
    draw,
    ready,
    /** The captures to have at hand, the most urgent first. */
    want: (captures: number[]) => {
      wanted = captures;
      void catchUp();
    },
    /** Moves one unpacked capture to the graphics card, for a moment when nothing moves. True if there are more. */
    settle: () => {
      tidy();
      const next = wanted.find((capture) => waiting.has(capture));
      if (next !== undefined) open(next);
      return waiting.size > 0;
    },
  };
};
