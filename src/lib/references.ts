import { getCollection, type CollectionEntry } from "astro:content";
import listed from "@/content/intel/references.json";
import { intelPages } from "@/lib/intel";

export type Reference = CollectionEntry<"references">["data"];

const byId = new Map((await getCollection("references")).map(({ id, data }) => [id, data]));

export const references: Reference[] = listed.map(({ id }) => byId.get(id)!);
export const referenceHref = (id: string) => `${intelPages.int3.href}/${id}`;
