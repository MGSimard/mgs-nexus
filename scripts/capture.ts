import { spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const port = 9333;
const work = join(import.meta.dirname, "..", "src", "content", "work");
const hideScrollbar = `(() => { const s = document.createElement("style"); s.id = "mgs-capture"; s.textContent = "html{scrollbar-width:none!important}::-webkit-scrollbar{display:none!important}"; document.head.append(s); return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))); })()`;

const installedChrome = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find((p) => existsSync(p));

const open = (url: string) => {
  const child = spawn(
    installedChrome ?? chromium.executablePath(),
    [
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${join(tmpdir(), "mgs-nexus-capture")}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-features=CalculateNativeWinOcclusion",
      "--disable-backgrounding-occluded-windows",
      "--disable-renderer-backgrounding",
      "--start-maximized",
      url,
    ],
    { detached: true, stdio: "ignore" }
  );
  child.unref();
  console.log(`Opened ${url}. Press F11, frame the shot, then run: pnpm capture shoot <id>`);
};

const nextName = (id: string) => {
  const prefix = `${id}_`;
  const taken = readdirSync(join(work, id))
    .filter((f) => f.startsWith(prefix) && f.endsWith(".webp"))
    .map((f) => f.slice(prefix.length, -".webp".length))
    .filter((n) => /^\d+$/.test(n))
    .map(Number);
  return `${id}_${Math.max(0, ...taken) + 1}.webp`;
};

const addToGallery = (id: string, file: string) => {
  const path = join(work, id, "index.md");
  const lines = readFileSync(path, "utf8").split("\n");
  const at = lines.findIndex((l) => /^gallery:/.test(l));
  if (at < 0) throw new Error(`${path} has no gallery key.`);
  lines[at] = "gallery:";
  let end = at + 1;
  while (lines[end]?.startsWith("  - ")) end++;
  lines.splice(end, 0, `  - ./${file}`);
  writeFileSync(path, lines.join("\n"));
};

type Target = { type: string; url: string; webSocketDebuggerUrl: string };
type Cdp = Awaited<ReturnType<typeof connect>>;

const connect = async (url: string) => {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  let next = 0;
  const waiting = new Map<number, (message: { result?: unknown; error?: { message: string } }) => void>();
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data));
    if (typeof message.id !== "number") return;
    const settle = waiting.get(message.id);
    if (typeof settle !== "function") return;
    waiting.delete(message.id);
    settle(message);
  });
  const send = (method: string, params: object = {}) =>
    new Promise<unknown>((resolve, reject) => {
      const id = ++next;
      waiting.set(id, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression: string) =>
    (
      (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })) as {
        result: { value: unknown };
      }
    ).result.value;
  return { send, evaluate, close: () => ws.close() };
};

const shoot = async (id: string) => {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`"${id}" isn't a work id.`);
  if (!existsSync(join(work, id, "index.md"))) throw new Error(`src/content/work/${id}/index.md doesn't exist.`);
  const targets: Target[] = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  let page: { target: Target; cdp: Cdp } | undefined;
  for (const target of targets.filter((t) => t.type === "page" && /^https?:/.test(t.url))) {
    const cdp = await connect(target.webSocketDebuggerUrl);
    if (await cdp.evaluate("document.visibilityState === 'visible'")) {
      page = { target, cdp };
      break;
    }
    cdp.close();
  }
  if (!page) throw new Error("No visible tab in the capture window. Run: pnpm capture open <url>");
  const { cdp, target } = page;
  await cdp.evaluate(hideScrollbar);
  const { data } = (await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true })) as { data: string };
  await cdp.evaluate(`document.getElementById("mgs-capture")?.remove()`);
  cdp.close();
  const png = Buffer.from(data, "base64");
  const file = nextName(id);
  const { width, height } = await sharp(png)
    .resize({ width: 2560, height: 2560, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 90, effort: 6 })
    .toFile(join(work, id, file));
  addToGallery(id, file);
  console.log(`${target.url} → src/content/work/${id}/${file} (${width}×${height})`);
};

if (import.meta.main) {
  const [command, arg] = process.argv.slice(2);
  if (command === "open") open(arg ?? "about:blank");
  else if (command === "shoot" && arg) await shoot(arg);
  else console.log("Usage: pnpm capture open [url] | pnpm capture shoot <id>");
  process.exit(0);
}
