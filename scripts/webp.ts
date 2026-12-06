import sharp from "sharp";

export const toWebp = (input: string | Buffer) =>
  sharp(input, { animated: true })
    .resize({ width: 2560, height: 2560, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 90, effort: 6 });
