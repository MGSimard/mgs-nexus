import type { UiDialogElement } from "@ui-sdk/web/dialog";
import { cursorOf } from "@/lib/press-picture";

/** Milliseconds the picture trails behind the mouse, and about a quarter of the time zooming takes. */
const TRAIL = 70;
const MOST = 4;
/** Letting go of a pinch this close to the whole picture goes back to it. */
const NEARLY_WHOLE = 1.1;

const between = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value));

/**
 * Shows a picture from a viewer larger than the window. A mouse looks around by moving, a finger by dragging and a
 * keyboard with the arrow keys. Two fingers pinch it larger or smaller. A press or Escape goes back to the whole picture.
 */
export const zoomable = (viewer: UiDialogElement<string>, layer: HTMLElement) => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let picture: HTMLImageElement | undefined;
  let button: HTMLElement | undefined;
  let rest = new DOMRect();
  let size = 1;
  let now = { x: 0, y: 0, scale: 1 };
  let aim = now;
  let closing = false;
  const fingers = new Map<number, { x: number; y: number }>();
  let frame = 0;
  let before = 0;

  const paint = (time: number) => {
    frame = 0;
    if (!picture) return;
    const share = still.matches || fingers.size ? 1 : 1 - Math.exp(-(before ? time - before : 16) / TRAIL);
    before = time;
    const step = (from: number, to: number) => (Math.abs(to - from) < 0.001 ? to : from + (to - from) * share);
    now = { x: step(now.x, aim.x), y: step(now.y, aim.y), scale: step(now.scale, aim.scale) };
    picture.style.transform = `translate(${now.x}px, ${now.y}px) scale(${now.scale / size})`;
    const gap = Math.max(
      Math.abs(aim.x - now.x),
      Math.abs(aim.y - now.y),
      Math.abs(aim.scale - now.scale) * rest.width
    );
    if (gap > 0.3) return schedule();
    before = 0;
    if (closing) clear();
  };
  function schedule() {
    frame ||= requestAnimationFrame(paint);
  }

  /** Puts the picture's top left corner somewhere in the window without leaving a gap at any edge it can reach. */
  const place = (left: number, top: number, scale = aim.scale) => {
    const fit = (start: number, length: number, room: number) =>
      length <= room ? (room - length) / 2 : between(start, room - length, 0);
    aim = {
      x: fit(left, rest.width * scale, layer.clientWidth) - rest.left,
      y: fit(top, rest.height * scale, layer.clientHeight) - rest.top,
      scale,
    };
    schedule();
  };
  const follow = (x: number, y: number) => {
    // The edges are reached a little before the mouse is at the edge of the window.
    const share = (at: number, room: number) => between((at / room - 0.08) / 0.84, 0, 1);
    place(
      share(x, layer.clientWidth) * (layer.clientWidth - rest.width * aim.scale),
      share(y, layer.clientHeight) * (layer.clientHeight - rest.height * aim.scale)
    );
  };
  const move = (x: number, y: number) => place(aim.x + rest.left + x, aim.y + rest.top + y);

  /** The middle of the fingers on the picture, and how far apart they are. */
  const grip = () => {
    const [one, two = one] = [...fingers.values()] as [{ x: number; y: number }, { x: number; y: number }?];
    return { x: (one.x + two.x) / 2, y: (one.y + two.y) / 2, apart: Math.hypot(one.x - two.x, one.y - two.y) };
  };

  function clear() {
    layer.hidden = true;
    layer.replaceChildren();
    picture = undefined;
    closing = false;
  }

  const close = () => {
    if (!picture || closing) return;
    closing = true;
    fingers.clear();
    aim = { x: 0, y: 0, scale: 1 };
    layer.removeAttribute("data-open");
    viewer.removeAttribute("dismissible");
    button?.setAttribute("aria-pressed", "false");
    schedule();
  };

  const open = (image: HTMLImageElement, pressed: HTMLElement, event: MouseEvent) => {
    if (picture) return close();
    button = pressed;
    rest = image.getBoundingClientRect();
    const sharp = Number(image.getAttribute("width")) / (rest.width * devicePixelRatio);
    size = sharp > 1.4 ? Math.min(sharp, MOST) : 2;
    const zoomed = image.cloneNode() as HTMLImageElement;
    picture = zoomed;
    picture.alt = "";
    picture.loading = "eager";
    // The file that is already here shows behind the sharper one until that has loaded.
    picture.style.background = `url("${image.currentSrc}") 0 0 / 100% 100%`;
    picture.sizes = `${Math.ceil(rest.width * size)}px`;
    // Laid out as large as it gets and scaled down from there. Scaled up instead, it can turn blurry in Safari.
    picture.style.left = `${rest.left}px`;
    picture.style.top = `${rest.top}px`;
    picture.style.width = `${rest.width * size}px`;
    picture.style.height = `${rest.height * size}px`;
    now = { x: 0, y: 0, scale: 1 };
    aim = { x: 0, y: 0, scale: size };
    layer.replaceChildren(picture);
    // Left there, the first file would be drawn along with the sharper one on every frame. Closing before the sharper one
    // is ready makes Firefox refuse, and then there is nothing to do.
    zoomed.decode().then(
      () => (zoomed.style.background = ""),
      () => {}
    );
    layer.style.cursor = cursorOf(pressed.querySelector<SVGElement>("svg:last-of-type")!);
    layer.hidden = false;
    // Without a layout in between, the backdrop would appear at once instead of fading in.
    layer.getBoundingClientRect();
    layer.setAttribute("data-open", "");
    // Escape and Android's Back go to `dismissattempt` while the viewer can't be dismissed.
    viewer.setAttribute("dismissible", "false");
    pressed.setAttribute("aria-pressed", "true");
    const byKeyboard = event.detail === 0;
    const touched = event instanceof PointerEvent && event.pointerType === "touch";
    if (!byKeyboard && !touched) return follow(event.clientX, event.clientY);
    const x = byKeyboard ? 0.5 : (event.clientX - rest.left) / rest.width;
    const y = byKeyboard ? 0.5 : (event.clientY - rest.top) / rest.height;
    place(layer.clientWidth / 2 - x * rest.width * size, layer.clientHeight / 2 - y * rest.height * size);
  };

  viewer.addEventListener("dismissattempt", close);
  layer.addEventListener("click", close);
  layer.addEventListener("pointerdown", ({ pointerType, pointerId, clientX, clientY }) => {
    if (pointerType !== "mouse" && fingers.size < 2 && !closing) fingers.set(pointerId, { x: clientX, y: clientY });
  });
  layer.addEventListener("pointermove", ({ pointerType, pointerId, clientX, clientY }) => {
    if (closing) return;
    if (pointerType === "mouse") return follow(clientX, clientY);
    if (!fingers.has(pointerId)) return;
    const from = grip();
    fingers.set(pointerId, { x: clientX, y: clientY });
    const to = grip();
    const scale = from.apart ? between((aim.scale * to.apart) / from.apart, 1, MOST) : aim.scale;
    // What is under the middle of the fingers stays under it.
    const grown = scale / aim.scale;
    place(to.x - (from.x - aim.x - rest.left) * grown, to.y - (from.y - aim.y - rest.top) * grown, scale);
  });
  for (const end of ["pointerup", "pointercancel"] as const) {
    layer.addEventListener(end, ({ pointerId }) => {
      const pinched = fingers.size === 2;
      if (fingers.delete(pointerId) && pinched && aim.scale < NEARLY_WHOLE) close();
    });
  }
  viewer.addEventListener("focusin", ({ target }) => target !== button && close());
  viewer.addEventListener(
    "keydown",
    (event) => {
      if (!picture || closing) return;
      const steps: Record<string, [number, number]> = {
        ArrowLeft: [0.2, 0],
        ArrowRight: [-0.2, 0],
        ArrowUp: [0, 0.2],
        ArrowDown: [0, -0.2],
      };
      const step = steps[event.key];
      if (!step) return;
      event.preventDefault();
      event.stopPropagation();
      move(step[0] * layer.clientWidth, step[1] * layer.clientHeight);
    },
    { capture: true }
  );
  addEventListener("resize", () => {
    if (!picture) return;
    close();
    clear();
  });

  return open;
};
