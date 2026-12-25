export const hash = (...parts: number[]) => {
  let h = 2166136261;
  for (const part of parts) h = Math.imul(h ^ (part + 0x9e37), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
