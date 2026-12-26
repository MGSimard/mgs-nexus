import { getImage } from "astro:assets";
import planetShell from "@/assets/planet-shell.webp";

const smaller = await getImage({ src: planetShell, width: 1600, widths: [512, 672, 1024, 1600], quality: 90 });

export const planet = {
  src: smaller.src,
  srcset: `${smaller.srcSet.attribute}, ${planetShell.src} ${planetShell.width}w`,
};
