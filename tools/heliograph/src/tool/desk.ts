// The light desk: a slider and a colour for every group of lamps. Nothing is traced again when one moves.
import type { V3 } from "../engine/shape.ts";
import type { Desk, Level, State, World } from "../engine/world.ts";
import { h } from "./dom.ts";

export type Levels = Record<string, number | Level>;
const level = (l: number | Level | undefined): Level => (typeof l === "number" ? { power: l } : (l ?? { power: 1 }));
/** How much of each layer a picture uses: the state, then the desk, then what the desk says for that view alone. */
export function gains(
  world: World,
  desk: Desk,
  layers: string[],
  view: string | undefined,
  state: State,
  trial: Levels = {}
) {
  const on = world.lights?.(state) ?? {};
  return layers.map((name) =>
    [
      level(on[name]),
      level(desk.everywhere[name]),
      level(view ? desk.views[view]?.[name] : undefined),
      level(trial[name]),
    ].reduce<V3>((c, l) => c.map((v, k) => v * l.power * (l.tint?.[k] ?? 1)) as V3, [1, 1, 1])
  );
}
/** Changes some sliders. Anything back at normal leaves the file. */
export function setLevels(desk: Desk, set: Levels, view?: string) {
  const next = structuredClone(desk),
    to = view ? (next.views[view] ??= {}) : next.everywhere;
  for (const [name, l] of Object.entries(set)) {
    const v = { ...to[name], ...level(l) };
    if (v.tint?.every((t) => t > 0.995)) delete v.tint;
    if (v.power === 1 && !v.tint) delete to[name];
    else to[name] = v;
  }
  if (view && !Object.keys(next.views[view]!).length) delete next.views[view];
  return next;
}
const toHex = (t: V3 = [1, 1, 1]) =>
  "#" +
  t
    .map((v) =>
      Math.round(Math.min(1, v) ** (1 / 2.2) * 255)
        .toString(16)
        .padStart(2, "0")
    )
    .join("");
const fromHex = (s: string) => {
  const c = [1, 3, 5].map((i) => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2),
    top = Math.max(...c, 0.001);
  return c.map((v) => +(v / top).toFixed(3)) as V3;
};

interface Panel {
  desk: Desk;
  layers: string[];
  view?: string;
  viewTitle?: string;
  alone: boolean;
  unsaved: boolean;
  /** The one shown by itself. */ solo: string;
  solos(layer: string): void;
  change(d: Desk): void;
  setAlone(on: boolean): void;
  keep(): void;
  reset(): void;
}
export function deskPanel(p: Panel) {
  let desk = p.desk;
  const view = p.alone ? p.view : undefined,
    name = (l: string) => l[0]!.toUpperCase() + l.slice(1);
  const keep = h("button", { onclick: p.keep, disabled: !p.unsaved }, "Keep these lights"),
    reset = h("button", { onclick: p.reset, disabled: !p.unsaved }, "Undo changes");
  const change = (layer: string, l: Partial<Level>) => {
    const now = level((view ? desk.views[view] : desk.everywhere)?.[layer]);
    desk = setLevels(desk, { [layer]: { ...now, ...l } }, view);
    keep.disabled = reset.disabled = false;
    p.change(desk);
  };
  return h(
    "section",
    {},
    h("h2", {}, "Light desk"),
    h(
      "div",
      { className: "desk" },
      ...p.layers.flatMap((l) => {
        const now = level((view ? desk.views[view] : desk.everywhere)?.[l]),
          said = h("output", {}, `${Math.round(now.power * 100)}%`);
        // The slider is squared, so the dark end, where the eye notices most, gets the most room.
        return [
          h(
            "button",
            { "aria-pressed": p.solo === l, title: "Show only this light", onclick: () => p.solos(l) },
            name(l)
          ),
          h("input", {
            type: "range",
            "aria-label": name(l),
            min: 0,
            max: 2,
            step: 0.01,
            value: Math.sqrt(now.power),
            oninput: (e: Event) => {
              const v = (e.target as HTMLInputElement).valueAsNumber ** 2,
                power = Math.abs(v - 1) < 0.03 ? 1 : +v.toFixed(3);
              said.textContent = `${Math.round(power * 100)}%`;
              change(l, { power });
            },
          }),
          said,
          h("input", {
            type: "color",
            value: toHex(now.tint),
            "aria-label": `${name(l)} tint`,
            oninput: (e: Event) => change(l, { tint: fromHex((e.target as HTMLInputElement).value) }),
          }),
        ];
      })
    ),
    h(
      "div",
      { className: "stack" },
      !!p.view &&
        h(
          "label",
          {},
          `Only for ${p.viewTitle}`,
          h("input", {
            type: "checkbox",
            checked: p.alone,
            onchange: (e: Event) => p.setAlone((e.target as HTMLInputElement).checked),
          })
        ),
      h("div", { className: "pair" }, keep, reset)
    )
  );
}
