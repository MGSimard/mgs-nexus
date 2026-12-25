import type { APIRoute } from "astro";
import { createIndex } from "pagefind";
import { parseHtml, removeElements, textOf } from "@/lib/html";
import { logPath, publishedLogs } from "@/lib/logs";

export async function getStaticPaths() {
  const logs = await publishedLogs();
  if (!logs.length) return [];
  const { index, errors } = await createIndex();
  if (!index) throw new Error(errors.join("\n"));
  try {
    for (const log of logs) {
      const { title, description } = log.data;
      const body = parseHtml(log.rendered!.html);
      removeElements(body, ["script", "style"]);
      const result = await index.addCustomRecord({
        url: logPath(log),
        language: "en",
        content: [title, description, textOf(body, " ")].join("\n"),
        meta: { title },
      });
      if (result.errors.length) throw new Error(result.errors.join("\n"));
    }
    const result = await index.getFiles();
    if (result.errors.length) throw new Error(result.errors.join("\n"));
    return result.files.map(({ path, content }) => ({ params: { file: path }, props: { content } }));
  } finally {
    await index.deleteIndex();
  }
}

export const GET: APIRoute = ({ params, props }) => {
  const type = params.file!.endsWith(".js") ? "text/javascript" : "application/octet-stream";
  return new Response(props.content, { headers: { "Content-Type": type } });
};
