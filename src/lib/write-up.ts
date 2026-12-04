const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const inline = (s: string) =>
  escape(s)
    .replace(/(^|[\s("])_([^_]+?)_(?=[\s.,;:!?)"]|$)/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');

const flat = (s: string) => s.trim().replace(/\s*\n\s*/g, " ");

export const writeUp = (paragraphs: string[]) =>
  paragraphs
    .map((block) => {
      const heading = block.match(/^#+\s*(.+?)(?:\n([\s\S]*))?$/);
      if (!heading) return `<p>${inline(flat(block))}</p>`;
      const rest = heading[2]?.trim();
      return `<h3>${inline(heading[1]!)}</h3>${rest ? `<p>${inline(flat(rest))}</p>` : ""}`;
    })
    .join("");
