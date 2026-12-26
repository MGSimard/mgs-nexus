import { readFileSync } from "node:fs";
import { join } from "node:path";
import { saveBookmark } from "../src/lib/save-bookmark.ts";

const [page, quotedPage] = process.argv.slice(2).map((file) => JSON.parse(readFileSync(file, "utf8")) as unknown);

try {
  const { name, text, images, quote } = await saveBookmark(join(import.meta.dirname, ".."), page, quotedPage);
  const pictures = images.length + (quote?.images.length ?? 0);
  console.log(`Saved ${name}'s post with ${pictures} pictures${quote ? `, quoting ${quote.name}` : ""}:\n\n${text}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
