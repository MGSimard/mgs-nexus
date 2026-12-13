import { stack as saved } from "@/content/stack/stack";

const files = import.meta.glob<string>("/src/content/stack/logos/*.svg", {
  eager: true,
  query: "?url",
  import: "default",
});

const logoAt = (path: string) => {
  const logo = files[path.replace("./", "/src/content/stack/")];
  if (!logo) throw new Error(`stack.ts lists a logo that doesn't exist: ${path}`);
  return logo;
};

export const stack = saved.map(({ name, icon, tools }) => ({
  name,
  id: name.toLowerCase(),
  icon,
  tools: tools
    .map((tool) => ({ ...tool, logo: logoAt(tool.logo) }))
    .sort((a, b) => Number(a.retired ?? false) - Number(b.retired ?? false)),
}));
