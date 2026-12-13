export const intelPages = {
  int1: { name: "INT1", href: "/intel/int1", icon: "address" },
  int2: { name: "INT2", href: "/intel/int2", icon: "ribbon" },
  int3: { name: "INT3", href: "/intel/int3", icon: "aperture" },
} as const;

export type IntelPage = keyof typeof intelPages;
