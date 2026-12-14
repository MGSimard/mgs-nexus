import { getCollection, type CollectionEntry } from "astro:content";

export type Log = CollectionEntry<"logs">;

export async function publishedLogs() {
  const logs = await getCollection(
    "logs",
    ({ data, filePath }) => !data.draft && (import.meta.env.DEV || !filePath?.startsWith("src/content/logs/fixtures/"))
  );
  for (const log of logs) {
    if (!log.body?.trim()) throw new Error(`Missing body in ${log.filePath}`);
  }
  return logs.sort((a, b) => b.data.published.getTime() - a.data.published.getTime() || a.id.localeCompare(b.id));
}

export const logPath = (log: Log) => `/logs/${log.id}`;
export const logDate = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "UTC" });
