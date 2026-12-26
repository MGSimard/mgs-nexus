import type { UiTabsElement } from "@ui-sdk/web/tabs";
import { pushIn, type View } from "@/lib/push-in";

/** Pixels of scrolling that walk through one capture. */
const LENGTH = 480;
/** The last part of a capture, where the next one opens at its far end. */
const TURN = 0.45;
/** How far into a capture the slideshow drifts before it walks on. */
const DRIFT = 0.4;
const DISSOLVE = 280;
/** Pixels per millisecond above which letting go of a swipe carries on to the next capture. */
const FLICK = 0.3;
/** The most pixels drawn for a stage as large as the window, where more would drop frames on a slow graphics card. */
const MOST = 3e6;

const between = (value: number) => Math.min(1, Math.max(0, value));

interface Options {
  /** Comes to rest only on whole captures, and shows the slide itself there. */
  whole?: boolean;
}

export interface Walk {
  /** Walks this many captures on, or back. */
  step: (by: number) => void;
  /** Shows a page at once. */
  show: (page: number) => void;
  /** Lets the current capture come closer by itself for this many milliseconds. 0 stops it. */
  drift: (time: number) => void;
}

/**
 * Lets the reader scroll, swipe or drag through captures. They are walked into, on a stage that covers the slides. Only
 * the current capture's slide is ever there, so without a stage, under reduced motion or without WebGL 2, the next
 * capture takes its place at once.
 */
export const walkCaptures = (
  tabs: UiTabsElement,
  frame: HTMLElement,
  stage: HTMLElement,
  { whole = false }: Options = {}
): Walk => {
  const slides = [...frame.children];
  const dashes = [...tabs.querySelectorAll<HTMLElement>("ui-tabs-tab button")];
  const images = [...frame.querySelectorAll<HTMLImageElement>("img:not(.blur)")];
  const backdrops = [...frame.querySelectorAll<HTMLImageElement>(".blur")];
  const count = images.length;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const rests = images.map((image) => whole || image.hasAttribute("data-plays"));
  const wrap = (index: number) => ((index % count) + count) % count;

  // These run on past the last capture instead of starting over, so walking from the last to the first goes forward.
  let at = 0;
  let place = 0;
  let aim = 0;
  let speed = 0;

  let scrolled = 0;
  let scrolling = false;
  let wheeled = false;
  let forward = true;
  let heading = 1;
  let drift = 0;
  let hand: { x: number; y: number } | undefined;
  let swipe: { x: number; from: number; goal: number; last: number; time: number; speed: number } | undefined;
  let dragged = false;
  let on = false;
  let last: View = { capture: 0, walked: 0 };
  let cut: { from: View; start: number } | undefined;
  let frameId = 0;
  let before = 0;
  let renderer: ReturnType<typeof pushIn> | null = null;

  const staged = () => !still.matches && renderer !== undefined;
  const drifting = () => on && !!drift && !rests[wrap(at)] && aim < at + DRIFT;
  const ready = (index: number) => !!renderer?.ready(wrap(index));

  /** A hidden image only loads once it is asked to. The neighbours wait for the capture the reader is looking at. */
  const load = () => {
    const ask = (index: number) => {
      for (const image of slides[wrap(index)]!.querySelectorAll("img")) image.loading = "eager";
    };
    const current = images[wrap(at)]!;
    const askBoth = () => [at + 1, at - 1].forEach(ask);
    ask(at);
    if (current.complete) askBoth();
    else current.addEventListener("load", askBoth, { once: true });
  };

  const select = () => {
    tabs.api.select(String(wrap(at) + 1));
    // The arrow keys count from the dash that has focus.
    if (dashes.includes(document.activeElement as HTMLElement)) dashes[wrap(at)]!.focus({ preventScroll: true });
  };

  let blurs = [...stage.querySelectorAll<HTMLImageElement>(".blur")];
  let blurred = 0;
  const blur = async () => {
    const capture = wrap(at);
    if (!blurs.length || capture === blurred) return;
    blurred = capture;
    const [front, back] = blurs as [HTMLImageElement, HTMLImageElement];
    const backdrop = backdrops[capture]!;
    backdrop.loading = "eager";
    await backdrop.decode().catch(() => {});
    if (blurred !== capture) return;
    back.src = backdrop.currentSrc;
    back.setAttribute("data-front", "");
    front.removeAttribute("data-front");
    blurs = [back, front];
  };

  const move = (now: number) => {
    const passed = before ? Math.min(50, now - before) : 0;
    before = now;
    if (drifting()) aim = Math.min(at + DRIFT, aim + drift * passed);
    // Once the scrolling stops, a capture that is already opening opens all the way, in the direction of travel.
    if (scrolling && !hand && now - scrolled > 180) {
      scrolling = false;
      // As many notches back as forward can add up to just below the start, which isn't walking back to the last one.
      const room = Math.floor(aim + 0.001);
      const opening = aim - room > 1 - TURN;
      if (whole && wheeled) aim = forward ? Math.ceil(aim - 0.001) : room;
      else if (opening && (forward || whole)) aim = room + 1;
      else if (rests[wrap(room)]) aim = room;
      else if (opening) aim = room + 1 - TURN;
    }
    const pull = swipe ? 0.05 : scrolled ? 0.012 : 0.0065;
    const gap = place - aim;
    const push = (speed + pull * gap) * passed;
    const fade = Math.exp(-pull * passed);
    speed = (speed - pull * push) * fade;
    place = aim + (gap + push) * fade;
    if (Math.abs(place - aim) < 0.0005 && Math.abs(speed) < 0.00001) {
      place = aim;
      speed = 0;
    }
    // A capture that hasn't loaded yet keeps the reader in the one they are leaving, in both directions.
    const room = Math.floor(place);
    const held =
      aim < place ? (ready(room) ? place : room + 1) : ready(room + 1) ? place : Math.min(place, room + 1 - TURN);
    if (!cut && held !== place) {
      place = held;
      speed = 0;
    }
    if (!scrolled) return;
    const next = Math.floor(place + TURN / 2);
    if (next === at) return;
    at = next;
    select();
  };

  const paint = (now: number) => {
    frameId = 0;
    if (!staged()) {
      stage.removeAttribute("data-on");
      on = false;
      before = 0;
      return;
    }
    if (renderer === null) {
      renderer = pushIn(stage.querySelector("canvas")!, images, schedule, whole ? MOST : Infinity);
      renderer?.fit();
    }
    if (!renderer) return;
    move(now);
    const room = Math.floor(place);
    if (cut && !cut.start && ready(room)) cut.start = now;
    const dissolved = cut?.start ? between((now - cut.start) / DISSOLVE) : 0;
    if (dissolved === 1) cut = undefined;
    if (aim !== place) heading = Math.sign(aim - place);
    const near = [room, room + heading, room - heading];
    if (!whole) near.push(room + heading * 2, room + heading * 3);
    renderer.want([...near.map(wrap), ...(cut ? [cut.from.capture] : [])]);
    void blur();
    const here: View = { capture: wrap(room), walked: place - room };
    if (cut) on = renderer.draw(cut.from, here, dissolved);
    else {
      const turn = between((here.walked - 1 + TURN) / TURN);
      const ahead: View = { capture: wrap(room + 1), walked: here.walked - 1 };
      on = renderer.draw(here, ahead, turn);
      last = turn > 0.5 ? ahead : here;
    }
    // The canvas only has the first frame of an animated capture, so at rest it makes way for the slide, which plays.
    const resting = rests[wrap(at)] && !cut && !scrolling && place === at && aim === at;
    stage.toggleAttribute("data-on", on && !resting);
    // The slideshow's drift is too slow to show a dropped frame, so it counts as resting.
    const more = !cut && Math.abs(aim - place) < 0.03 && renderer.settle();
    if (scrolling || place !== aim || cut?.start || drifting() || more) schedule();
    else before = 0;
  };

  function schedule() {
    frameId ||= requestAnimationFrame(paint);
  }

  const go = (steps: number) => {
    at += steps;
    scrolled = 0;
    scrolling = false;
    aim = at;
    if (!on || Math.abs(steps) > 1) {
      if (on) cut = { from: last, start: 0 };
      place = at;
      speed = 0;
    }
    schedule();
  };
  const step = (by: number) => {
    go(by);
    select();
  };
  const show = (page: number) => {
    at = place = aim = page - 1;
    speed = scrolled = 0;
    scrolling = false;
    cut = undefined;
    select();
    schedule();
  };

  tabs.addEventListener("valuechange", ({ detail }) => {
    const ahead = wrap(Number(detail.value) - 1 - at);
    if (ahead) go(ahead <= count / 2 ? ahead : ahead - count);
    load();
  });
  for (const button of tabs.querySelectorAll<HTMLElement>("[data-step]"))
    button.addEventListener("click", () => step(Number(button.dataset.step)));

  // A finger or a mouse walks: a swipe as long as the frame is wide is one capture. Up and down stays with the page.
  frame.addEventListener("pointerdown", ({ isPrimary, button, clientX, clientY }) => {
    dragged = false;
    swipe = undefined;
    // A second finger is a pinch, which belongs to the browser.
    hand = isPrimary && button === 0 ? { x: clientX, y: clientY } : undefined;
  });
  frame.addEventListener("pointermove", ({ isPrimary, pointerId, clientX, clientY, timeStamp }) => {
    if (!hand || !isPrimary) return;
    if (!swipe) {
      const across = Math.abs(clientX - hand.x);
      if (across < 6 || across < Math.abs(clientY - hand.y)) return;
      frame.setPointerCapture(pointerId);
      dragged = true;
      swipe = { x: clientX, from: place, goal: aim, last: hand.x, time: timeStamp - 16, speed: 0 };
    }
    const passed = Math.max(1, timeStamp - swipe.time);
    swipe.speed += ((swipe.last - clientX) / passed - swipe.speed) * Math.min(1, passed / 40);
    swipe.last = clientX;
    swipe.time = timeStamp;
    if (!staged()) return;
    aim = swipe.from + (swipe.x - clientX) / frame.clientWidth;
    if (swipe.speed) forward = swipe.speed > 0;
    scrolled = performance.now();
    scrolling = true;
    wheeled = false;
    schedule();
  });
  const lift = ({ isPrimary, timeStamp }: PointerEvent) => {
    if (!isPrimary) return;
    const done = swipe;
    hand = swipe = undefined;
    if (!done) return;
    const flicked = Math.abs(done.speed) > FLICK && timeStamp - done.time < 80;
    if (!staged()) {
      const across = done.x - done.last;
      if (flicked || Math.abs(across) > frame.clientWidth / 4) step(Math.sign(across));
      return;
    }
    schedule();
    if (!flicked) {
      scrolled -= 180;
      return;
    }
    // Counted from where the last swipe was going, so quick swipes one after the other add up.
    scrolling = false;
    aim = Math.floor(done.goal + TURN / 2) + Math.sign(done.speed);
  };
  frame.addEventListener("pointerup", lift);
  frame.addEventListener("pointercancel", lift);
  // Letting go of the mouse after a drag also clicks, and a click on the picture is one of its buttons.
  frame.addEventListener("click", (event) => dragged && event.stopImmediatePropagation(), { capture: true });
  // A press would drag the image away or put focus on a slide that is about to be hidden.
  frame.addEventListener("mousedown", (event) => {
    event.preventDefault();
    frame.focus({ preventScroll: true });
  });
  frame.addEventListener("keydown", (event) => {
    const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!by || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    step(by);
  });

  let locked = 0;
  let sum = 0;
  let notched = false;
  let notches = 0;
  frame.addEventListener(
    "wheel",
    (event) => {
      const across = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      // Where the page itself scrolls, on a phone or in a short window, up and down belongs to the page.
      const scrolls = !tabs.closest("ui-dialog") && document.documentElement.scrollHeight > innerHeight + 1;
      if (event.ctrlKey || (scrolls && !across)) return;
      event.preventDefault();
      const delta = across ? event.deltaX : event.deltaY;
      const distance = event.deltaMode ? delta * 33 : delta;
      const now = performance.now();
      if (!distance) return;
      if (staged()) {
        const fresh = now - scrolled > 180;
        // A mouse wheel turns in notches of 120, whatever the screen's scaling makes of `deltaY`. A trackpad can hit a
        // multiple of 120 in the middle of a scroll, so only the first event can start a run of notches.
        const { wheelDelta = 0 } = event as WheelEvent & { wheelDelta?: number };
        const wasNotched = notched;
        notched = wheelDelta !== 0 && wheelDelta % 120 === 0 && (fresh || wasNotched);
        if (whole && notched) {
          // The first notch walks all the way to the next capture. Quick ones after it add up before they walk further.
          if (fresh) notches = aim;
          notches += distance / LENGTH;
          forward = distance > 0;
          aim = forward ? Math.ceil(notches - 0.001) : Math.floor(notches + 0.001);
          scrolled = now;
          scrolling = false;
          schedule();
          return;
        }
        if (!scrolled) aim = place;
        scrolled = now;
        scrolling = true;
        wheeled = true;
        forward = distance > 0;
        aim += distance / LENGTH;
        schedule();
        return;
      }
      if (now < locked) return;
      sum = now - scrolled > 180 ? distance : sum + distance;
      scrolled = now;
      if (Math.abs(sum) < 60) return;
      locked = now + 450;
      step(Math.sign(sum));
      sum = 0;
    },
    { passive: false }
  );

  new ResizeObserver(() => {
    renderer?.fit();
    schedule();
  }).observe(stage);
  still.addEventListener("change", schedule);
  load();

  return {
    step,
    show,
    drift: (time) => {
      drift = time && DRIFT / time;
      schedule();
    },
  };
};
