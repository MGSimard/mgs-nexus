import { defineVariants } from "@/lib/variants";

export default defineVariants({
  variants: {
    variant: ["display", "tab"],
    tone: ["primary", "secondary"],
    align: ["end", "center"],
  },
  defaults: { variant: "display", tone: "primary", align: "end" },
  states: {
    disabled: { disabled: true },
    current: { current: true },
  },
  exclude: [
    { variant: "tab", tone: "secondary" },
    { variant: "tab", align: "center" },
    { variant: "display", state: "current" },
  ],
});
