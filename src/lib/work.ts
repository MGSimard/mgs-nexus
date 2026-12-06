import { getCollection, type CollectionEntry } from "astro:content";
import { z } from "astro/zod";
import rawPlatforms from "@/content/work/platforms.json";

export type Discipline = "web" | "game";

export const disciplines = {
  web: { name: "Web Development", short: "Web", launch: "Launch site" },
  game: { name: "Game Development", short: "Game", launch: "Launch game" },
} as const satisfies Record<Discipline, { name: string; short: string; launch: string }>;

export type Project = {
  id: string;
  discipline: Discipline;
  platform: string;
  entry: CollectionEntry<"work">;
} & CollectionEntry<"work">["data"];

const platformList = z.array(z.strictObject({ name: z.string().min(1), projects: z.array(z.string().min(1)) }));
const platformsSchema = z.strictObject({ web: platformList, game: platformList });

const assemble = (platforms: unknown, entries: CollectionEntry<"work">[]) => {
  const parsed = platformsSchema.parse(platforms);
  const byId = new Map(entries.map((e) => [e.id, e]));
  const seen = new Map<string, string>();
  const errors: string[] = [];
  const build = (discipline: Discipline) =>
    parsed[discipline].flatMap(({ name, projects }) =>
      projects.flatMap((id) => {
        const where = `${discipline} › ${name}`;
        const before = seen.get(id);
        if (before) {
          errors.push(`platforms.json lists "${id}" twice: ${before} and ${where}.`);
          return [];
        }
        seen.set(id, where);
        const entry = byId.get(id);
        if (!entry) {
          errors.push(
            `platforms.json lists "${id}" under ${where}, but src/content/work/${id}/index.md doesn't exist.`
          );
          return [];
        }
        return [{ id, discipline, platform: name, entry, ...entry.data } satisfies Project];
      })
    );
  const web = build("web");
  const game = build("game");
  for (const id of byId.keys()) {
    if (!seen.has(id)) errors.push(`src/content/work/${id}/ isn't in platforms.json. Add it under a Platform.`);
  }
  if (errors.length) throw new Error(errors.join("\n"));
  return { web, game };
};

export const { web, game } = assemble(rawPlatforms, await getCollection("work"));
export const all = [...web, ...game];

export const hero = (p: Project) => p.gallery[0] ?? p.thumbnail;
