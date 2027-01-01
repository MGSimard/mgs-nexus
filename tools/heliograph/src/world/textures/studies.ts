import library from "./pbr/materials.json" with { type: "json" };

export type Study = keyof typeof library;
export const studies = Object.keys(library) as Study[];

export const variants = {
  "hybrid-basalt": "split-basalt",
  "procedural-basalt": "split-basalt",
  "natural-basalt": "split-basalt",
  "machined-alloy": "brushed-alloy",
} as const satisfies Record<string, Study>;
export type Variant = keyof typeof variants;
export type Sample = Study | Variant;
export const parentStudy = (id: Sample): Study =>
  Object.hasOwn(variants, id) ? variants[id as Variant] : (id as Study);
const alternatives = Object.keys(variants) as Variant[];
export const courtyardFinish: Partial<Record<Study, Variant>> = {
  "split-basalt": "natural-basalt",
  "brushed-alloy": "machined-alloy",
};
export const samples = studies.flatMap<Sample>((id) => [id, ...alternatives.filter((name) => variants[name] === id)]);

export function studySize(id: Sample): [number, number] {
  const { width, height } = library[parentStudy(id)];
  const scale = Math.min(1.12 / width, 1.5 / height);
  return [width * scale, height * scale];
}
