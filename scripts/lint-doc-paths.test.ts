import { resolve } from "node:path";
import { expect, test } from "vitest";
import { createFixture } from "./fixture.ts";

const SCRIPT = resolve(import.meta.dirname, "lint-doc-paths.ts");

test("reports a backticked repo path that does not exist, with its line, but not one in a fenced code block", () => {
  const { code, out } = createFixture(SCRIPT, {
    "docs/a.md": "```\n`src/fenced.ts`\n```\n\nSee `src/missing.ts`.\n",
  }).run();
  expect(code).toBe(1);
  expect(out).toMatch(/docs\/a\.md:5 .*src\/missing\.ts/);
  expect(out).not.toContain("fenced");
});
