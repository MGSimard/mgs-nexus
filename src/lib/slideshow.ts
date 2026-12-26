import type { Walk } from "@/lib/walk";

/** Milliseconds each capture shows, and how long the captures are left alone before the slideshow starts again. */
const INTERVAL = 5000;

/**
 * Walks on to the next capture by itself. Using the captures stops it, and it starts again once they have been left
 * alone for as long as it shows one of them. It waits while a mouse is over them or they are out of view, and never runs
 * under reduced motion.
 */
export const playSlideshow = (captures: HTMLElement, frame: HTMLElement, walk: Walk, busy: () => boolean) => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let left = true;
  let hovered = false;
  let seen = true;
  let typing = false;
  let idle = 0;
  let turn = 0;

  const update = () => {
    const plays = left && seen && !hovered && !document.hidden && !still.matches;
    if (plays === !!turn) return;
    walk.drift(plays ? INTERVAL : 0);
    // A screen reader hears the new capture when the reader turned to it, and not every time the slideshow does.
    frame.ariaLive = plays ? "off" : "polite";
    if (plays) turn = window.setInterval(() => walk.step(1), INTERVAL);
    else {
      clearInterval(turn);
      turn = 0;
    }
  };

  const wait = () => {
    clearTimeout(idle);
    idle = window.setTimeout(() => {
      const held = captures.matches(":active") || (typing && captures.contains(document.activeElement));
      if (busy() || held) return wait();
      left = true;
      update();
    }, INTERVAL);
  };
  const stop = () => {
    left = false;
    update();
    wait();
  };

  // Escape leaves focus on the captures even for someone holding a mouse, so focus only counts until the mouse moves.
  addEventListener("keydown", () => (typing = true), { capture: true });
  addEventListener("pointermove", () => (typing = false), { capture: true, passive: true });

  for (const use of ["pointerdown", "wheel", "keydown"]) captures.addEventListener(use, stop, { passive: true });
  captures.addEventListener("focusin", () => typing && stop());
  captures.addEventListener("pointermove", () => left || wait(), { passive: true });
  captures.addEventListener("pointerenter", ({ pointerType }) => {
    hovered = pointerType === "mouse";
    update();
  });
  captures.addEventListener("pointerleave", () => {
    hovered = false;
    if (!left) wait();
    update();
  });
  document.addEventListener("visibilitychange", update);
  still.addEventListener("change", update);
  new IntersectionObserver(([entry]) => {
    seen = entry!.isIntersecting;
    update();
  }).observe(frame);
  update();

  return { stop };
};
