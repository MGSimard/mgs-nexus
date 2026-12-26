export const imageWidths = (w: number) => [960, 1280, 1600, 2048, 2560].filter((x) => x < w).concat(w);
