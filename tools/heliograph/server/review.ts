import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { type Sample, courtyardFinish, parentStudy, samples, studies } from "../src/world/textures/studies.ts";

const ids = process.argv.slice(2);
const survey = ids.length === 1 && ids[0] === "--survey";
const requested = ids.filter((id): id is Sample => samples.some((sample) => sample === id));
if (!survey && (!requested.length || requested.length !== ids.length))
  throw new Error("Choose --survey or one or more of " + samples.join(", "));
const selected = survey
  ? studies.map((id) => courtyardFinish[id] ?? id)
  : new Set(requested.flatMap((id) => [parentStudy(id), id]));

const root = join(import.meta.dirname, "../renders/review", new Date().toISOString().replaceAll(":", "-"));
mkdirSync(root, { recursive: true });
console.log(root);
const server = spawn(process.execPath, [join(import.meta.dirname, "mcp.ts")], { stdio: ["pipe", "pipe", "inherit"] });
const replies = createInterface({ input: server.stdout })[Symbol.asyncIterator]();
let request = 0;
async function capture(name: string, args: object) {
  const message = { jsonrpc: "2.0", method: "tools/call", id: ++request, params: { name: "look", arguments: args } };
  server.stdin.write(JSON.stringify(message) + "\n");
  const line = await replies.next();
  if (line.done) throw new Error("Heliograph closed during " + name);
  const { result, error } = JSON.parse(line.value);
  const frame = result?.content[0];
  if (!frame?.data) throw new Error(name + ": " + (error?.message ?? frame?.text));
  const info = JSON.parse(result.content[1].text);
  if (!name.endsWith("-object") && !info.objects_across_the_picture[2].split(", ")[2].includes("stone.control"))
    throw new Error("Study camera missed the sample in " + name);
  writeFileSync(join(root, name + ".png"), Buffer.from(frame.data, "base64"));
  writeFileSync(join(root, name + ".json"), JSON.stringify({ args, info }, null, 2));
  console.log(name);
}

try {
  for (const id of selected) {
    const common = { mode: "cinematic", width: survey ? 512 : 960, samples: survey ? 16 : 48 };
    const state = { study: id, relief: true, review: true, hdri: false, focus: false, bloom: false, glare: false };
    const study = { ...common, view: "study", state };
    if (!survey) {
      await capture(id + "-flat", { ...study, state: { ...state, relief: false } });
      await capture(id + "-front", study);
      await capture(id + "-rake", { ...study, lights: { rake: 1.6 } });
      await capture(id + "-angle", { ...study, at: [-4.43, -0.79, 1.41], yaw: 123, pitch: 0, lens: 46 });
    }
    await capture(id + "-object", { ...common, view: parentStudy(id), state: survey ? { relief: true } : state });
  }
} finally {
  server.stdin.end();
}
