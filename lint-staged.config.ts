import { relative } from "node:path";
import type { Configuration } from "lint-staged";

const binary = /\.(webp|png|jpe?g|gif|avif|ico|woff2?|ttf|otf)$/i;

const chunked = (command: string, files: readonly string[]) => {
  const args = files.filter((f) => !binary.test(f)).map((f) => JSON.stringify(relative(process.cwd(), f)));
  const commands: string[] = [];
  let line = command;
  for (const arg of args) {
    if (line.length + arg.length > 4000 && line !== command) {
      commands.push(line);
      line = command;
    }
    line += ` ${arg}`;
  }
  if (line !== command) commands.push(line);
  return commands;
};

export default {
  "*": (files) => chunked("oxfmt --no-error-on-unmatched-pattern", files),
  "*.{ts,js,mjs,cjs,astro}": "oxlint --no-error-on-unmatched-pattern",
  "src/**/*.{astro,css}": "stylelint",
} satisfies Configuration;
