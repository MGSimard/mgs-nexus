export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
type Child = Node | string | false | undefined;
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<Record<string, unknown>> = {},
  ...kids: Child[]
) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props))
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v as EventListener);
    else if (k in e && !k.startsWith("aria")) (e as Record<string, unknown>)[k] = v;
    else e.setAttribute(k, String(v));
  e.append(...(kids.filter((k) => typeof k === "string" || k instanceof Node) as (Node | string)[]));
  return e;
}
