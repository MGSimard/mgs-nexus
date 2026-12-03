import { describe, expect, test } from "vitest";
import { defineVariants } from "./variants";

const card = defineVariants({
  variants: { tone: ["plain", "alert"], density: ["tight", "loose"], cornerStyle: ["cut"] },
  defaults: { tone: "plain", density: "loose", cornerStyle: "cut" },
});

describe("defineVariants", () => {
  test("writes one data attribute per axis, filling unset axes from the defaults", () => {
    expect(card.data({ tone: "alert" })).toEqual({
      "data-tone": "alert",
      "data-density": "loose",
      "data-corner-style": "cut",
    });
  });

  test("lists every combination of the axes, in declared order", () => {
    expect(card.combos()).toEqual([
      { tone: "plain", density: "tight", cornerStyle: "cut" },
      { tone: "plain", density: "loose", cornerStyle: "cut" },
      { tone: "alert", density: "tight", cornerStyle: "cut" },
      { tone: "alert", density: "loose", cornerStyle: "cut" },
    ]);
  });

  test("leaves out combinations that match an exclude rule", () => {
    const badge = defineVariants({
      variants: { tone: ["plain", "alert"], density: ["tight", "loose"] },
      defaults: { tone: "plain", density: "loose" },
      exclude: [{ tone: "alert", density: "tight" }],
    });
    expect(badge.combos()).toEqual([
      { tone: "plain", density: "tight" },
      { tone: "plain", density: "loose" },
      { tone: "alert", density: "loose" },
    ]);
  });

  test("an exclude rule naming a state hides only that state, and only for the combinations it matches", () => {
    const badge = defineVariants({
      variants: { tone: ["plain", "alert"] },
      defaults: { tone: "plain" },
      states: { current: { current: true }, open: { open: true } },
      exclude: [{ tone: "alert", state: "current" }],
    });
    expect(badge.combos()).toEqual([{ tone: "plain" }, { tone: "alert" }]);
    expect(badge.shows({ tone: "alert" }, "current")).toBe(false);
    expect(badge.shows({ tone: "alert" }, "open")).toBe(true);
    expect(badge.shows({ tone: "plain" }, "current")).toBe(true);
  });
});
