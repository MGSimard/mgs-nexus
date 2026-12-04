import raw from "./work-projects.json";

const ORIGIN = "https://mgsimard.dev";

export type Tier = "gray" | "green" | "blue" | "purple" | "yellow" | "red";
export const TIER_NAME: Record<Tier, string> = {
  gray: "Standard",
  green: "Enhanced",
  blue: "Deluxe",
  purple: "Superior",
  yellow: "Prestige",
  red: "Contraband",
};

export type Project = {
  id: string;
  n: string;
  title: string;
  discipline: "web" | "game";
  section: string;
  thumb: string;
  gallery: string[];
  overview: string;
  paragraphs: string[];
  features: string[];
  stack: string[];
  label: string;
  link: string | null;
  repo: string | null;
  wip: boolean;
  tier: Tier;
};

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const tierFor = (discipline: "web" | "game", section: string, i: number, wip: boolean): Tier => {
  if (wip) return "red";
  if (discipline === "web") {
    if (section === "Standalone") return i < 3 ? "yellow" : i < 8 ? "purple" : "blue";
    if (section === "Joint Projects") return "blue";
    if (section === "Frontend Mentor") return "green";
    return "gray";
  }
  if (section === "Halo Infinite") return "purple";
  if (section === "Tower Unite") return i === 0 ? "yellow" : "blue";
  return "green";
};

let count = 0;
type RawGroup = {
  section: string;
  projects: {
    title: string;
    thumbnail: string;
    label: string;
    carouselImages: { url: string }[];
    overview: string;
    features: string[];
    stack: string;
    description?: string;
    link: string | null;
    githubRepo: string | null;
  }[];
};

const build = (discipline: "web" | "game", groups: RawGroup[]) =>
  groups.flatMap((g) =>
    g.projects.map((p, i) => {
      const wip = /\(WIP\)/.test(p.title);
      count++;
      return {
        id: slug(p.title.replace(/\s*\(WIP\)/, "")),
        n: String(count).padStart(3, "0"),
        title: p.title.replace(/\s*\(WIP\)/, ""),
        discipline,
        section: g.section,
        thumb: ORIGIN + p.thumbnail,
        gallery: p.carouselImages.map((c) => ORIGIN + c.url),
        overview: p.overview,
        paragraphs: (p.description ?? "")
          .split(/\n\s*\n/)
          .map((s: string) => s.trim())
          .filter(Boolean),
        features: p.features,
        stack: p.stack.split(/,\s*/),
        label: p.label,
        link: p.link,
        repo: p.githubRepo,
        wip,
        tier: tierFor(discipline, g.section, i, wip),
      } satisfies Project;
    })
  );

export const web = build("web", raw.webdev);
export const game = build("game", raw.gamedev);
export const all = [...web, ...game];

export const sections = [
  ...raw.webdev.map((g) => ({ discipline: "web" as const, name: g.section, count: g.projects.length })),
  ...raw.gamedev.map((g) => ({ discipline: "game" as const, name: g.section, count: g.projects.length })),
];

export const featured = ["station-58", "simdraft", "deathrun", "mgs-recs", "junk-flea", "sonata"].map((id) =>
  all.find((p) => p.id === id)!
);

export const hero = (p: Project) => p.gallery[0] ?? p.thumb;
