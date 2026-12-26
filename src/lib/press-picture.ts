const CURSOR = 32;

/** A button's own icon on a small plate, so the mouse shows what a press does. */
export const cursorOf = (icon: SVGElement) => {
  const token = (name: string) => getComputedStyle(icon).getPropertyValue(name);
  const plate = `<rect x=".5" y=".5" width="31" height="31" fill="${token("--background")}" stroke="${token("--border")}"/>`;
  const glyph = `<g transform="translate(6 6) scale(1.25)" fill="${token("--foreground")}" fill-rule="evenodd">${icon.innerHTML}</g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CURSOR}" height="${CURSOR}">${plate}${glyph}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${CURSOR / 2} ${CURSOR / 2}, pointer`;
};

/**
 * Lets a picture be pressed where its `PictureButtons` lie: the left quarter, the middle half and the right quarter. A
 * picture on its own has one button, which covers all of it.
 */
export const pressPicture = (picture: HTMLElement, buttons: HTMLElement) => {
  const all = [...buttons.querySelectorAll("button")];
  const cursors = new Map<HTMLElement, string>();

  const buttonAt = (x: number) => {
    const { left, width } = picture.getBoundingClientRect();
    const across = (x - left) / width;
    return (across < 0.25 ? all[0] : across > 0.75 ? all.at(-1) : (all[1] ?? all[0]))!;
  };

  picture.addEventListener("click", (event) => {
    buttonAt(event.clientX).dispatchEvent(new PointerEvent("click", event));
  });
  picture.addEventListener("pointermove", ({ pointerType, clientX }) => {
    if (pointerType !== "mouse") return;
    const button = buttonAt(clientX);
    if (!cursors.has(button)) cursors.set(button, cursorOf(button.querySelector("svg")!));
    picture.style.cursor = cursors.get(button)!;
  });
};
