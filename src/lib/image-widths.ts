export const imageWidths = (w: number) => [960, 1600, 2560].filter((x) => x < w).concat(w);
