export const intelPages = {
  int1: { name: "INT1", href: "/intel/int1" },
  int2: { name: "INT2", href: "/intel/int2" },
  int3: { name: "INT3", href: "/intel/int3" },
} as const;

export type IntelPage = keyof typeof intelPages;

export const builtIntelPages: readonly IntelPage[] = ["int1", "int2", "int3"];
