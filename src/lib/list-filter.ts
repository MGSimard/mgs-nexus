export type ListFilter = { search: string; tags: readonly string[] };

export type FilterItem = { "data-filter-text": string; "data-filter-tags": string };

export const filterParams = { search: "q", tag: "tag" } as const;

export const filterItem = (text: readonly string[], tags: readonly string[]): FilterItem => ({
  "data-filter-text": [...text, ...tags].join("\n").toLowerCase(),
  "data-filter-tags": JSON.stringify(tags),
});

export const matchesFilter = (item: FilterItem, { search, tags }: ListFilter) => {
  const itemTags: string[] = JSON.parse(item["data-filter-tags"]);
  return item["data-filter-text"].includes(search.trim().toLowerCase()) && tags.every((tag) => itemTags.includes(tag));
};

export const readFilter = (params: URLSearchParams, knownTags: readonly string[]): ListFilter => {
  const tags = params.getAll(filterParams.tag);
  return { search: params.get(filterParams.search) ?? "", tags: knownTags.filter((tag) => tags.includes(tag)) };
};

export const writeFilter = (params: URLSearchParams, { search, tags }: ListFilter) => {
  params.delete(filterParams.search);
  params.delete(filterParams.tag);
  if (search.trim()) params.set(filterParams.search, search.trim());
  for (const tag of tags) params.append(filterParams.tag, tag);
};
