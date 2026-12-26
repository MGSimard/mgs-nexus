export const imageFile = (image: { src: string }) => {
  if ("fsPath" in image && typeof image.fsPath === "string") return image.fsPath;
  throw new Error(`Missing local file path for ${image.src}`);
};
