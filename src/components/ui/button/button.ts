import { defineVariants } from "@/lib/variants";

export default defineVariants({
  variants: {
    variant: ["display", "tab", "icon"],
    tone: ["primary", "secondary"],
    align: ["end", "center"],
  },
  defaults: { variant: "display", tone: "primary", align: "end" },
});
