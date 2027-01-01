// Gives an agent the tool's eyes and hands. It starts the tool if it isn't running, and opens a hidden Chrome if no page is open.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";

const ROOT = join(import.meta.dirname, ".."),
  URL_ = "http://localhost:5180",
  sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const point = {
  type: "array",
  items: { type: "number" },
  minItems: 3,
  maxItems: 3,
  description: "Position in metres: x right, y forward, z up.",
};
const camera = {
  at: point,
  yaw: { type: "number", description: "Degrees. 0 faces +y, and positive turns left." },
  pitch: { type: "number", description: "Degrees. Positive looks up." },
  lens: { type: "number", description: "Millimetres. 24 is wide, and 85 is a close-up." },
};
const mode = {
  type: "string",
  enum: ["wireframe", "grey", "fullbright", "textured", "classic", "cinematic"],
  description: "classic is the 1997 renderer, and cinematic is path traced. textured is the fastest look at a change.",
};
const state = { type: "object", description: 'World state to change for this, such as {"lights": false}.' };
const lights = {
    type: "object",
    description:
      'Other light desk settings to try for this, by lamp group: {"plate": 0.5} or {"sky": {"power": 1.5, "tint": [0.6, 0.8, 1]}}. They multiply what\'s there.',
  },
  greys = {
    type: "boolean",
    description: "In five greys, to see whether the picture still reads without detail and colour.",
  };
const TOOLS = [
  {
    name: "status",
    description:
      "What the tool is doing now: where the user is looking, errors in the world or shaders, dead ends, and render progress. Check it after every edit.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "world",
    description:
      "Everything in the world: chapters, views and what they lead to, objects with their bounds, lamps, materials and sky.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "look",
    description:
      "A picture from a view or from any camera, in any mode, without moving the user's screen. Without a view or position it shows what the user sees. With `object` it shows that object on its own, framed and lit, which is the way to judge a shape while making it. Also names the objects across the picture. Asking again with only other lights or greys is instant.",
    inputSchema: {
      type: "object",
      properties: {
        view: { type: "string" },
        object: {
          type: "string",
          description:
            "One object, or a group such as step.*, away from everything else. Turn around it with yaw and pitch.",
        },
        ...camera,
        mode,
        state,
        width: { type: "number", description: "Pixels, up to 1920. Normally 1120." },
        samples: { type: "number", description: "More is cleaner and slower." },
        cut: {
          type: "number",
          description: "Hide everything above this height in the live modes, to see into rooms from above.",
        },
        full: { type: "boolean", description: "Full detail in wireframe and grey." },
        old: { type: "boolean", description: "classic at 392 lines and 256 colours." },
        highlight: { type: "string", description: "An object to pick out in the live modes." },
        lights,
        greys,
        raw: { type: "boolean", description: "cinematic with its grain left in, to check the cleaning." },
        fine: {
          type: "boolean",
          description:
            "cinematic the way finished pictures are made: stone carved again for this camera, and smooth edges on bright things. Takes about 10 seconds.",
        },
      },
    },
  },
  {
    name: "lights",
    description:
      "The light desk. Returns one picture with every lamp group's light on its own, then all together, then in five greys. With `set` it first changes the desk and saves it to the chosen level's light file. Changing lights never needs a new trace, so try things freely.",
    inputSchema: {
      type: "object",
      properties: {
        view: { type: "string" },
        ...camera,
        state,
        set: {
          ...lights,
          description: 'New settings by lamp group, such as {"plate": 1.5}. 1 is normal. They replace what\'s there.',
        },
        only_this_view: { type: "boolean", description: "Keep the change to this view." },
        lights,
        samples: { type: "number" },
      },
    },
  },
  {
    name: "probe",
    description:
      "What is at one spot of a picture and why it looks the way it does: object, material, position, which way it faces, how bright it is, how much of its light comes from each lamp group, and what a mirror there would show.",
    inputSchema: {
      type: "object",
      properties: {
        view: { type: "string" },
        ...camera,
        x: { type: "number", description: "0 is the left edge and 1 the right." },
        y: { type: "number", description: "0 is the top and 1 the bottom." },
        state,
        lights,
      },
    },
  },
  {
    name: "measure",
    description:
      "The light in a picture as numbers, before the film curve: the average, each lamp group's share, and a 6 by 4 grid. To check the lighting itself, run it with proof 1 and proof 2. Both must give the same numbers.",
    inputSchema: {
      type: "object",
      properties: {
        view: { type: "string" },
        ...camera,
        state,
        width: { type: "number", description: "Pixels. Normally 320." },
        samples: { type: "number", description: "Normally 64." },
        proof: {
          type: "number",
          enum: [0, 1, 2],
          description: "1 finds lamps only by aiming at them, and 2 only by bouncing into them.",
        },
      },
    },
  },
  {
    name: "sheet",
    description: "Every view in one picture.",
    inputSchema: { type: "object", properties: { mode, samples: { type: "number" } } },
  },
  {
    name: "render",
    description:
      "Makes the finished pictures in renders/, for every state a player can reach. It skips what's up to date, and a change that is only on the light desk takes a second or two.",
    inputSchema: {
      type: "object",
      properties: {
        views: { type: "array", items: { type: "string" } },
        style: { type: "string", enum: ["classic", "cinematic", "both"] },
        samples: { type: "number" },
        again: { type: "boolean", description: "Trace them even if they're up to date." },
        wait: { type: "boolean", description: "Wait until they are done." },
      },
    },
  },
  {
    name: "remake",
    description:
      "Makes every shape again. Only needed after changing a helper that a shape() call doesn't list among its arguments.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "show",
    description: "Moves the user's own screen to a view, camera or mode, or opens the map or play mode.",
    inputSchema: {
      type: "object",
      properties: {
        view: { type: "string" },
        ...camera,
        mode,
        state,
        map: { type: "boolean" },
        play: { type: "boolean" },
        highlight: { type: "string" },
      },
    },
  },
];
const level = {
  type: "string",
  enum: ["lab", "adventure"],
  description: "Choose the Render lab or Adventure. Required when both levels are open.",
};
const hidden = new Set<ReturnType<typeof spawn>>();
async function ready(query: string) {
  const pages = () =>
    fetch(`${URL_}/studio/status${query}`)
      .then((r) => r.json() as Promise<{ pages: number }>)
      .then(
        (s) => s.pages,
        () => -1
      );
  if ((await pages()) < 0) {
    spawn(process.execPath, [join(ROOT, "../../node_modules/vite/bin/vite.js")], {
      cwd: ROOT,
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    }).unref();
    for (let i = 0; i < 60 && (await pages()) < 0; i++) await sleep(250);
    if ((await pages()) < 0)
      throw new Error("The tool didn't start. Run `pnpm heliograph` from the MGS Nexus root to see why.");
  }
  for (let i = 0; i < 12 && (await pages()) === 0; i++) await sleep(250);
  if ((await pages()) === 0) {
    const chrome = [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA]
      .map((p) => join(p ?? "", "Google/Chrome/Application/chrome.exe"))
      .find(existsSync);
    if (!chrome) throw new Error(`Open ${URL_}/${query} in Chrome or Edge first.`);
    const profile = join(ROOT, ".chrome", query === "?level=lab" ? "lab" : "adventure");
    const child = spawn(
      chrome,
      [
        "--headless=new",
        "--enable-unsafe-webgpu",
        "--ignore-gpu-blocklist",
        "--no-first-run",
        `--user-data-dir=${profile}`,
        "--window-size=1600,900",
        URL_ + "/" + query,
      ],
      { stdio: "ignore" }
    );
    hidden.add(child);
    child.once("exit", () => hidden.delete(child));
    for (let i = 0; i < 120 && (await pages()) === 0; i++) await sleep(250);
  }
}
process.on("exit", () => {
  for (const child of hidden) child.kill();
});
const reply = (id: unknown, result: unknown) =>
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, result }) + "\n");
const lines = createInterface({ input: process.stdin });
lines.on("close", () => process.exit());
lines.on("line", async (line) => {
  if (!line.trim()) return;
  const m = JSON.parse(line) as {
    id?: unknown;
    method: string;
    params?: { name: string; arguments?: unknown; protocolVersion?: string };
  };
  if (m.id === undefined) return;
  if (m.method === "initialize")
    return reply(m.id, {
      protocolVersion: m.params?.protocolVersion ?? "2025-06-18",
      capabilities: { tools: {} },
      serverInfo: { name: "heliograph-engine", version: "0.1.0" },
      instructions:
        "The world is code in tools/heliograph/src/world. Edit it, then look. The open page updates by itself.",
    });
  if (m.method === "tools/list")
    return reply(m.id, {
      tools: TOOLS.map((t) => ({
        ...t,
        inputSchema: { ...t.inputSchema, properties: { level, ...t.inputSchema.properties } },
      })),
    });
  if (m.method === "ping") return reply(m.id, {});
  if (m.method !== "tools/call")
    return process.stdout.write(
      JSON.stringify({ jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "Unknown method" } }) + "\n"
    );
  try {
    const { level: target, ...args } = (m.params!.arguments ?? {}) as { level?: string };
    if (target !== undefined && target !== "lab" && target !== "adventure") throw new Error("Choose lab or adventure.");
    const query = target ? `?level=${target}` : "";
    await ready(query);
    const r = (await fetch(`${URL_}/studio/call${query}`, {
      method: "POST",
      body: JSON.stringify({ tool: m.params!.name, args }),
    }).then((r) => r.json())) as { error?: string; image?: string; info?: unknown };
    if (r.error && m.params!.name !== "status") throw new Error(r.error);
    reply(m.id, {
      content: r.image
        ? [
            { type: "image", data: r.image, mimeType: "image/png" },
            { type: "text", text: JSON.stringify(r.info, null, 1) },
          ]
        : [{ type: "text", text: JSON.stringify(r, null, 1) }],
    });
  } catch (e) {
    reply(m.id, { content: [{ type: "text", text: e instanceof Error ? e.message : String(e) }], isError: true });
  }
});
