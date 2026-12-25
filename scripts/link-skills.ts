import { lstatSync, mkdirSync, symlinkSync, unlinkSync } from "node:fs";
import { dirname, join } from "node:path";

const link = join(import.meta.dirname, "..", ".claude", "skills");
const current = lstatSync(link, { throwIfNoEntry: false });

if (current && !current.isSymbolicLink()) {
  console.warn(
    ".claude/skills is a real folder, so it wasn't linked to .agents/skills. Move anything you want to keep into .agents/skills, delete .claude/skills, then run pnpm run prepare."
  );
} else {
  // Always remade, because Windows stores the full path and a moved repo would leave it pointing at the old place.
  if (current) unlinkSync(link);
  mkdirSync(dirname(link), { recursive: true });
  // Has to be a junction: Windows refuses "dir" symlinks unless Developer Mode is on. Other systems ignore the type.
  symlinkSync("../.agents/skills", link, "junction");
}
