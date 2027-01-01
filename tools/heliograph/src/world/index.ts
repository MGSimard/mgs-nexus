// The world: its chapters, its views and what each one leads to. Objects live in the other files of this folder.
import { defineWorld } from "../engine/world.ts";
import { dock } from "./dock.ts";
import desk from "./lights.json";

export default defineWorld({
  title: "Adventure",
  picture: [1920, 1080],
  exposure: 1.4,
  start: { view: "arrival", state: { lights: true } },
  chapters: [{ id: "dock", title: "The dock", start: "arrival" }],
  views: {
    arrival: {
      chapter: "dock",
      title: "Arrival",
      at: [0, -2, 3.2],
      yaw: 0,
      pitch: 3.6,
      lens: 24,
      links: [
        { on: "plate.*", to: "plates" },
        { on: "step.*", to: "steps" },
        { on: "floor", to: "waterline" },
        { on: "island", to: "island" },
      ],
    },
    steps: {
      chapter: "dock",
      title: "On the steps",
      at: [-4.6, 8.9, 3.1],
      yaw: -2,
      pitch: -11,
      lens: 20,
      links: [
        { on: "water", to: "waterline" },
        { edge: "right", to: "island" },
        { edge: "back", to: "arrival" },
      ],
    },
    waterline: {
      chapter: "dock",
      title: "At the water",
      at: [2.6, 7.4, 1.5],
      yaw: 8,
      pitch: 5,
      lens: 22,
      links: [
        { on: "island", to: "island" },
        { on: "step.*", to: "steps" },
        { edge: "back", to: "arrival" },
      ],
    },
    plates: {
      chapter: "dock",
      title: "Under the plates",
      at: [-2.2, 3.1, 2.5],
      yaw: 14,
      pitch: 30,
      lens: 26,
      links: [
        { on: "plate.*", does: (s) => ({ ...s, lights: !s.lights }), says: "Turn the lights on or off" },
        { edge: "back", to: "arrival" },
      ],
    },
    island: {
      chapter: "dock",
      title: "The island",
      at: [6.4, 9, 2.6],
      yaw: -22.5,
      pitch: 1.6,
      lens: 85,
      links: [{ edge: "back", to: "arrival" }],
    },
  },
  materials: {
    basalt: {
      kind: "stone",
      color: [0.042, 0.043, 0.047],
      color2: [0.098, 0.096, 0.097],
      rough: 0.36,
      bump: 0.35,
      grain: 9,
      wet: 0.7,
    },
    flags: {
      kind: "floor",
      color: [0.038, 0.039, 0.043],
      color2: [0.088, 0.086, 0.086],
      rough: 0.48,
      bump: 0.3,
      grain: 7,
      wet: 0.95,
    },
    rock: {
      kind: "stone",
      color: [0.034, 0.035, 0.038],
      color2: [0.075, 0.074, 0.076],
      rough: 0.5,
      bump: 0.4,
      grain: 7,
      wet: 0.4,
    },
    island: { kind: "stone", color: [0.04, 0.042, 0.047], color2: [0.085, 0.085, 0.09], rough: 0.9 },
    water: { kind: "water", color: [0.006, 0.008, 0.01], rough: 0.05 },
    plate: {
      kind: "dots",
      color: [0.05, 0.045, 0.042],
      rough: 0.45,
      metal: 0.6,
      bump: 0.5,
      grain: 6,
      glow: [84, 50, 24],
    },
    beacon: { kind: "glow", color: [0, 0, 0], glow: [14, 0.9, 0.5] },
  },
  desk: desk as never,
  lights: (state) => ({ plate: state.lights ? 1 : 0 }),
  build() {
    return {
      ...dock(),
      sky: {
        horizon: [0.42, 0.435, 0.465],
        zenith: [0.115, 0.122, 0.137],
        clouds: 1.5,
        fog: 0.0036,
        fogTop: 14,
        ambient: [0.072, 0.076, 0.087],
        key: { from: [0.35, 0.75, 0.55], color: [0.32, 0.345, 0.385] },
      },
    };
  },
});
