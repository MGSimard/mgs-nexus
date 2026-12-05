import { defineVariants } from "@/lib/variants";

export default defineVariants({
  variants: {
    variant: ["display", "tab", "icon"],
    tone: ["primary", "secondary"],
    align: ["end", "center"],
  },
  defaults: { variant: "display", tone: "primary", align: "end" },
  states: {
    current: { current: true },
  },
  exclude: [
    { variant: "tab", tone: "secondary" },
    { variant: "tab", align: "center" },
    { variant: "icon", tone: "secondary" },
    { variant: "icon", align: "center" },
    { variant: "display", state: "current" },
    { variant: "icon", state: "current" },
  ],
});
