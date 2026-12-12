import type { UiCarouselElement } from "@ui-sdk/web/carousel";

const loadNeighbors = (carousel: UiCarouselElement, page: number) => {
  const slides = [...carousel.querySelectorAll("ui-carousel-item")];
  const load = (offset: number) => {
    const images = slides.at((page - 1 + offset) % slides.length)!.querySelectorAll("img");
    for (const image of images) image.loading = "eager";
    return images[images.length - 1]!;
  };
  const current = load(0);
  const loadBothSides = () => {
    load(1);
    load(-1);
  };
  if (current.complete) loadBothSides();
  else current.addEventListener("load", loadBothSides, { once: true });
};

export const keepNeighborsLoaded = (carousel: UiCarouselElement, page: number) => {
  loadNeighbors(carousel, page);
  carousel.addEventListener("pagechangecomplete", (event) => loadNeighbors(carousel, event.detail.value));
};
