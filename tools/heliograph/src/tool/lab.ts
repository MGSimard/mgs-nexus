import { radiance } from "../engine/maps.ts";
import type { Optics, State } from "../engine/world.ts";
import { usePanorama } from "../world/lab/maps.ts";
import { samples } from "../world/textures/studies.ts";
import { h } from "./dom.ts";

type Change = (next: State) => void;
let panorama = "";
const groups = [
  [
    "Surfaces",
    [
      "textures",
      "wet",
      "wear",
      "salt",
      "relief",
      "flutes",
      "normals",
      "brushed",
      "bevels",
      "inlays",
      "decals",
      "debris",
    ],
  ],
  ["Light & air", ["colour", "slats", "clouds", "fog", "mist", "hdri", "ao"]],
  ["Cinematic", ["glass", "scatter", "aces", "bloom", "glare", "focus", "far"]],
] as const;
const labels: Record<string, string> = { ao: "AO", aces: "ACES", hdri: "HDRI" };

export function labSwitches(state: State, defaults: State, change: Change, busy: boolean) {
  function toggle(key: string) {
    const input = h("input", {
      type: "checkbox",
      checked: !!state[key],
      disabled: (key === "far" && !state.focus) || (key === "clouds" && !!state.hdri),
      onchange: (e: Event) => change({ ...state, [key]: (e.target as HTMLInputElement).checked }),
    });
    return h("label", {}, labels[key] ?? key[0]!.toUpperCase() + key.slice(1), input);
  }
  const material = h(
    "select",
    {
      "aria-label": "Material study",
      disabled: busy,
      onchange: (event: Event) => {
        const study = (event.target as HTMLSelectElement).value;
        const next = { ...state };
        if (study) next.study = study;
        else delete next.study;
        change(next);
      },
    },
    h("option", { value: "" }, "Original stone"),
    ...samples.map((id) =>
      h("option", { value: id, selected: id === state.study }, id[0]!.toUpperCase() + id.slice(1).replaceAll("-", " "))
    )
  );
  return h(
    "section",
    { className: "stack" },
    ...groups.map(([title, keys]) =>
      h(
        "div",
        {},
        h("h2", {}, title),
        title === "Surfaces" && h("label", { className: "study" }, "Study", material),
        h("div", { className: "switches" }, ...keys.map(toggle))
      )
    ),
    h(
      "button",
      {
        onclick: () => {
          panorama = "";
          usePanorama();
          change({ ...defaults });
        },
      },
      "Reset switches"
    )
  );
}

export function lensPanel(state: State, optics: Optics, change: Change) {
  if (!(state.hdri || state.bloom || state.glare || state.focus)) return "";
  function field(name: string, key: string, value: number, min: number, max: number, step: number) {
    return h(
      "label",
      {},
      name,
      h("input", {
        type: "number",
        min,
        max,
        step,
        value,
        onchange: (e: Event) => {
          const input = e.target as HTMLInputElement;
          if (!Number.isFinite(input.valueAsNumber)) {
            input.valueAsNumber = value;
            return;
          }
          change({ ...state, [key]: Math.min(max, Math.max(min, input.valueAsNumber)) });
        },
      })
    );
  }
  const message = h("p", { className: "soft", role: "status" }, panorama || "Built-in studio panorama");
  async function load(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const image = radiance(new Uint8Array(await file.arrayBuffer()));
      if (!message.isConnected) return;
      usePanorama(image);
      panorama = file.name + " · this session";
      change({ ...state });
    } catch (err) {
      message.textContent = err instanceof Error ? err.message : String(err);
      message.className = "bad";
    }
  }
  return h(
    "section",
    { className: "stack lens" },
    !!state.focus && h("h2", {}, "Lens"),
    !!state.focus && field("Aperture (f-stop)", "stop", optics.fStop!, 0.7, 32, 0.1),
    !!state.focus && !state.far && field("Focus (m)", "metres", optics.focus!, 0.1, 500, 0.01),
    !!state.focus && !!state.far && h("p", { className: "soft" }, "Far focus · 94 m"),
    !!state.focus &&
      state.metres !== undefined &&
      h(
        "button",
        {
          onclick: () => {
            const next = { ...state };
            delete next.metres;
            change(next);
          },
        },
        "Use camera focus"
      ),
    !!state.bloom && field("Bloom", "halo", optics.bloom!, 0, 0.5, 0.002),
    !!state.glare && field("Glare", "rays", optics.glare!, 0, 0.5, 0.002),
    !!state.hdri && h("h2", {}, "HDR environment"),
    !!state.hdri && field("Rotation (°)", "rotation", Number(state.rotation ?? 0), -360, 360, 1),
    !!state.hdri &&
      h("input", {
        type: "file",
        "aria-label": "Load a local Radiance HDR panorama",
        accept: ".hdr,.rgbe",
        onchange: load,
      }),
    !!state.hdri && message,
    !!state.hdri &&
      !!panorama &&
      h(
        "button",
        {
          onclick: () => {
            panorama = "";
            usePanorama();
            change({ ...state });
          },
        },
        "Use studio sky"
      )
  );
}
