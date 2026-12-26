import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { markdownToHtml } from "satteri";
import { expect, test } from "vitest";
import { workLinks, workSubset } from "./work-markdown.ts";

const writeUp = async (source: string) =>
  markdownToHtml(source, {
    mdastPlugins: [workSubset],
    hastPlugins: [workLinks],
    fileURL: pathToFileURL(resolve("src/content/work/demo/index.md")),
  });

test.each([
  ["a link with only spaces", "See [ ](https://example.com).", "write-up line 1: links without text aren't allowed"],
  ["a heading other than ##", "Intro\n\n### Story", "write-up line 3: headings other than ## aren't allowed"],
])("a write-up with %s fails the build", async (_, source, message) => {
  await expect(writeUp(source)).rejects.toThrow(message);
});
