export const intelPages = {
  resources: { name: "Resources", href: "/intel/resources", icon: "address" },
  bookmarks: { name: "Bookmarks", href: "/intel/bookmarks", icon: "ribbon" },
  references: { name: "References", href: "/intel/references", icon: "aperture" },
} as const;

export type IntelPage = keyof typeof intelPages;
