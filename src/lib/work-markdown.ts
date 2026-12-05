import { fileURLToPath } from "node:url";
import type { HastPluginEntry, MdastPluginEntry, PluginFactoryContext } from "satteri";

const inWork = (ctx: PluginFactoryContext) =>
  ctx.fileURL !== undefined &&
  /[\\/]src[\\/]content[\\/]work[\\/][^\\/]+[\\/]index\.md$/.test(fileURLToPath(ctx.fileURL));

const banned = {
  image: "images",
  imageReference: "images",
  html: "raw HTML",
  code: "code blocks",
  inlineCode: "inline code",
  list: "lists",
  blockquote: "quotes",
  table: "tables",
  thematicBreak: "horizontal rules",
  footnoteReference: "footnotes",
  footnoteDefinition: "footnotes",
  delete: "strikethrough",
} as const;

type Located = { position?: { start: { line: number } } | undefined };

export const workSubset: MdastPluginEntry = (ctx) => {
  if (!inWork(ctx)) return null;
  const file = fileURLToPath(ctx.fileURL!);
  const fail = (what: string) => (node: Located) => {
    throw new Error(
      `${file}, write-up line ${node.position?.start.line ?? "?"}: ${what} aren't allowed in a Work write-up.`
    );
  };
  return {
    name: "work-subset",
    options: { position: true },
    ...Object.fromEntries(Object.entries(banned).map(([type, what]) => [type, fail(what)])),
    heading(node: Located & { depth: number }) {
      if (node.depth !== 3) fail("headings other than ###")(node);
    },
  };
};

export const workLinks: HastPluginEntry = (ctx) =>
  inWork(ctx) && {
    name: "work-links",
    element: {
      filter: ["a"],
      visit(node, v) {
        v.setProperty(node, "target", "_blank");
        v.setProperty(node, "rel", "noreferrer");
      },
    },
  };
