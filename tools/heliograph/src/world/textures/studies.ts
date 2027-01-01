import library from "./pbr/materials.json";

export type Study = keyof typeof library;
export const studies = Object.keys(library) as Study[];

export function studySize(id: Study): [number, number] {
  const { width, height } = library[id];
  const scale = Math.min(1.12 / width, 1.5 / height);
  return [width * scale, height * scale];
}
