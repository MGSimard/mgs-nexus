import { defineVariants } from "@/lib/variants";

export default defineVariants({
  variants: {
    tier: ["gray", "green", "blue", "purple", "yellow", "red"],
  },
  defaults: { tier: "gray" },
  states: {
    open: { open: true },
  },
});
