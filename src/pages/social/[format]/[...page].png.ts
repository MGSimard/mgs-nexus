import type { APIRoute } from "astro";
import { logDate, publishedLogs } from "@/lib/logs";
import { dossierCacheKey, renderDossier, type Dossier } from "@/lib/dossier";
import { all } from "@/lib/work";

function heroPath(image: { src: string }) {
  if ("fsPath" in image && typeof image.fsPath === "string") return image.fsPath;
  throw new Error(`Missing local file path for social image ${image.src}`);
}

export async function getStaticPaths() {
  const cards = new Map<string, Dossier>();
  for (const project of all) {
    const hero = project.gallery[0];
    if (!hero) continue;
    cards.set(`work/${project.id}`, {
      file: heroPath(hero),
      title: project.title,
      section: "WORK",
      detail: `${project.discipline} / ${project.platform}`,
      icon: project.discipline === "web" ? "globe" : "dpad",
      abilities: project.abilities,
    });
  }
  for (const { id, data } of await publishedLogs()) {
    if (!data.hero) continue;
    cards.set(`logs/${id}`, {
      file: heroPath(data.hero),
      title: data.title,
      section: "LOGS",
      detail: logDate.format(data.published),
      icon: "nib",
      abilities: [],
    });
  }
  return Array.from(cards).flatMap(([page, card]) => {
    const cacheKey = dossierCacheKey(card);
    return ["opengraph", "twitter"].map((format) => ({ params: { format, page }, props: { card }, cacheKey }));
  });
}

export const GET: APIRoute<{ card: Dossier }> = async ({ params, props }) => {
  const png = await renderDossier(props.card, params.format === "twitter" ? 600 : 630);
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
};
