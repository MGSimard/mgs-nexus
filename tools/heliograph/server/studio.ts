// The tool's own server: it saves pictures, and passes an agent's requests on to the open page.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { type Picture, readExr, writeExr } from "./exr.ts";

const ROOT = join(import.meta.dirname, ".."),
  FOLDERS = ["renders", "shots"],
  LIMIT = 80e6;
const body = (r: IncomingMessage, limit = LIMIT) =>
  new Promise<Buffer>((done, fail) => {
    const parts: Buffer[] = [];
    let size = 0;
    r.on("data", (d: Buffer) => {
      size += d.length;
      if (size > limit) {
        fail(new Error("Too big"));
        r.destroy();
      } else parts.push(d);
    });
    r.on("end", () => done(Buffer.concat(parts)));
    r.on("error", fail);
  });
const send = (r: ServerResponse, value: unknown, code = 200) => {
  r.statusCode = code;
  r.setHeader("content-type", "application/json");
  r.end(JSON.stringify(value));
};

export function studio(): Plugin {
  return {
    name: "studio",
    // Pictures are output. Without this, saving one would reload the page.
    config: () => ({ server: { watch: { ignored: ["**/renders/**", "**/shots/**", "**/.chrome/**"] } } }),
    // A background worker imports the world too, and Vite would answer every edit by reloading the page for it. Each batch of work starts new workers anyway.
    hotUpdate: {
      order: "pre",
      handler() {
        for (const m of this.environment.moduleGraph.idToModuleMap.values())
          if (/[?&]worker_file\b/.test(m.url)) for (const used of m.importedModules) used.importers.delete(m);
      },
    },
    configureServer(server) {
      const waiting = new Map<string, { done(v: unknown): void; page: string; level: string; call: object }>();
      const pages = new Map<string, { time: number; level: string }>();
      let count = 0;
      server.ws.on("studio:bye", (d: { page: string }) => {
        pages.delete(d.page);
      });
      // A page that reloads takes its unanswered calls with it. They go to the page that replaced it.
      server.ws.on("studio:hello", (d: { page: string; level: string }) => {
        const now = Date.now();
        pages.set(d.page, { time: now, level: d.level });
        for (const w of waiting.values())
          if (w.level === d.level && w.page !== d.page && now - (pages.get(w.page)?.time ?? 0) > 5000) {
            w.page = d.page;
            server.ws.send("studio:call", { ...w.call, page: d.page });
          }
      });
      server.ws.on("studio:reply", (d: { id: string; result: unknown }) => {
        waiting.get(d.id)?.done(d.result);
        waiting.delete(d.id);
      });
      server.middlewares.use(
        "/studio",
        (request, response) =>
          void (async () => {
            // Other sites open in the same browser must not be able to write files or drive the tool.
            const origin = request.headers.origin;
            if (origin && origin !== `http://${request.headers.host}`)
              return send(response, { error: "Only the tool itself can use this." }, 403);
            const url = new URL(request.url!, "http://x"),
              level = url.searchParams.get("level");
            const live = [...pages]
              .filter(([, p]) => Date.now() - p.time < 6000 && (!level || p.level === level))
              .sort((a, b) => b[1].time - a[1].time);
            if (url.pathname === "/status") return send(response, { pages: live.length });
            const lab = url.pathname.startsWith("/lab/"),
              output = (folder: string) => join(ROOT, folder, lab ? "lab" : "");
            if (lab) url.pathname = url.pathname.slice(4);
            if (url.pathname === "/files")
              return send(
                response,
                Object.fromEntries(
                  FOLDERS.map((f) => [
                    f,
                    existsSync(output(f))
                      ? readdirSync(output(f), { withFileTypes: true })
                          .filter((d) => d.isFile())
                          .map((d) => d.name)
                      : [],
                  ])
                )
              );
            if (url.pathname === "/file") {
              const folder = url.searchParams.get("folder") ?? "",
                name = url.searchParams.get("name") ?? "";
              if (!FOLDERS.includes(folder) || !/^[\w.,=@-]+\.(png|json)$/.test(name))
                return send(response, { error: "Bad name" }, 400);
              const path = join(output(folder), name);
              if (request.method === "POST") {
                mkdirSync(output(folder), { recursive: true });
                writeFileSync(path, await body(request));
                return send(response, { path });
              }
              if (!existsSync(path))
                return name === "pictures.json" || name === "light.json"
                  ? send(response, {})
                  : send(response, { error: "Not found" }, 404);
              response.setHeader("content-type", name.endsWith("png") ? "image/png" : "application/json");
              response.setHeader("cache-control", "no-store");
              return void response.end(readFileSync(path));
            }
            if (url.pathname === "/desk" && request.method === "POST") {
              const path = join(ROOT, "src/world", lab ? "lab-lights.json" : "lights.json");
              writeFileSync(path, JSON.stringify(JSON.parse(String(await body(request))), null, 1) + "\n");
              return send(response, { path });
            }
            // Raw light: the size of a JSON note in 4 bytes, the note, then the numbers.
            if (url.pathname === "/negative") {
              const name = url.searchParams.get("name") ?? "";
              if (!/^[\w.,=@-]+\.exr$/.test(name)) return send(response, { error: "Bad name" }, 400);
              const path = join(output("renders"), name);
              if (request.method === "POST") {
                const b = await body(request, 2e9),
                  n = b.readUInt32LE(0);
                mkdirSync(output("renders"), { recursive: true });
                return send(response, {
                  path,
                  bytes: await writeExr(path, JSON.parse(b.toString("utf8", 4, 4 + n)) as Picture, b.subarray(4 + n)),
                });
              }
              if (!existsSync(path)) return send(response, { error: "Not found" }, 404);
              const { picture, data } = await readExr(path),
                note = Buffer.from(JSON.stringify(picture)),
                size = Buffer.alloc(4);
              size.writeUInt32LE(note.length);
              response.setHeader("cache-control", "no-store");
              response.write(size);
              response.write(note);
              return void response.end(data);
            }
            if (url.pathname === "/call" && request.method === "POST") {
              if (!live.length) return send(response, { error: "No page is open." }, 503);
              if (!level && live.some(([, p]) => p.level !== live[0]![1].level))
                return send(response, { error: "Both levels are open. Choose lab or adventure." }, 400);
              const { tool, args } = JSON.parse(String(await body(request))) as { tool: string; args: unknown },
                id = String(++count);
              const result = await new Promise<unknown>((done) => {
                const late = setTimeout(() => {
                  waiting.delete(id);
                  done({ error: "The page didn't answer in time." });
                }, 30 * 60e3);
                const [page, target] = live[0]!;
                waiting.set(id, {
                  done(v) {
                    clearTimeout(late);
                    done(v);
                  },
                  page,
                  level: target.level,
                  call: { id, tool, args },
                });
                server.ws.send("studio:call", { id, page, tool, args });
              });
              return send(response, result);
            }
            send(response, { error: "Not found" }, 404);
          })().catch((e) => send(response, { error: String(e) }, 500))
      );
    },
  };
}
