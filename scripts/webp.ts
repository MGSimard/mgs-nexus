import sharp from "sharp";

// No limit on height: some references are tall strips that people should be able to save at a readable width.
export const toWebp = (input: string | Buffer) =>
  sharp(input, { animated: true }).resize({ width: 2560, withoutEnlargement: true }).webp({ quality: 90, effort: 6 });
