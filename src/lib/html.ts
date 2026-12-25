import { hastToHtml, htmlToHast, type HastNode } from "satteri";

type Root = Extract<HastNode, { type: "root" }>;
type Element = Extract<HastNode, { type: "element" }>;

export const parseHtml = (html: string) => htmlToHast(html, { fragment: true }) as Root;
export const toHtml = (tree: Root) => hastToHtml(tree);

export function* elements(parent: Root | Element): Generator<Element> {
  for (const child of parent.children) {
    if (child.type !== "element") continue;
    yield child;
    yield* elements(child);
  }
}

export function removeElements(parent: Root | Element, tags: string[]) {
  for (let index = parent.children.length - 1; index >= 0; index--) {
    const child = parent.children[index]!;
    if (child.type !== "element") continue;
    if (tags.includes(child.tagName)) parent.children.splice(index, 1);
    else removeElements(child, tags);
  }
}

/** Adds `gap` after each element, so search doesn't join the words of two blocks into one. */
export const textOf = (parent: Root | Element, gap = ""): string =>
  parent.children
    .map((child) => (child.type === "text" ? child.value : child.type === "element" ? textOf(child, gap) + gap : ""))
    .join("");
