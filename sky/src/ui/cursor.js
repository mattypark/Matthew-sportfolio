// The site's own cursor, for a mouse or trackpad only; a finger never sees it.
// It is a small halftone cloud: dots on a grid fixed to the screen, each as big as it is near
// the pointer, so the cloud slides through the grid the way the clouds in the sky do. Over
// something to press it swells.
// Text fields keep the text cursor and the ball keeps its hand (cursor.css).
import { el, hoverPointer, reducedMotion } from "./dom.js";

const PRESSABLE = "a[href], button:not(:disabled), [role='button'], [role='slider'], summary";
const TEXT = "input, textarea, [contenteditable='true']";
const OWN_CURSOR = ".ball";

const GRID_PITCH = 8;
// Dots each side of the one nearest the pointer.
const GRID_REACH = 3;
// How far from the pointer a dot still shows (px): at rest and over something to press. A press
// pulls the cloud in to this share of its size.
const PUFF = { idle: 15, press: 25, down: 0.72 };
const PUFF_MS = 90;
// What is under a resting pointer can change without it moving (a press swaps the menu, a key
// moves to another entry), so the cursor looks again this long after a press or a key.
const LOOK_AGAIN_MS = [80, 500];

const ease = (elapsed, duration) => 1 - Math.exp(-elapsed / duration);

function dotGrid() {
  const dots = [];
  for (let row = -GRID_REACH; row <= GRID_REACH; row++) {
    for (let column = -GRID_REACH; column <= GRID_REACH; column++) {
      const place = { left: `${column * GRID_PITCH}px`, top: `${row * GRID_PITCH}px` };
      dots.push({ column, row, size: 0, element: el("span", { class: "cursor__dot", style: place }) });
    }
  }
  return { dots, element: el("div", { class: "cursor__grid" }, dots.map((dot) => dot.element)) };
}

export function createCursor({ app }) {
  if (!hoverPointer()) return null;

  const still = reducedMotion();
  const grid = dotGrid();
  const element = el(
    "div",
    { class: "cursor", "data-state": "idle", "data-shown": "false", "data-down": "false", "aria-hidden": "true" },
    grid.element,
  );

  let x = 0;
  let y = 0;
  let puff = PUFF.idle;
  let target = null;
  let frameAt = 0;
  let raf = 0;

  const stateOf = (node) => {
    if (!(node instanceof Element)) return "idle";
    if (node.closest(TEXT)) return "text";
    if (node.closest(OWN_CURSOR)) return "own";
    if (node.closest(PRESSABLE)) return "press";
    // The drawing in the middle of the sky, when it links somewhere (logo-link.js).
    return app.dataset.logo === "link" ? "press" : "idle";
  };

  // The cloud is never eased towards the pointer: the grid stays where it is on the screen, and
  // the dots around the pointer swell and shrink as it passes. Returns whether the cloud is
  // still changing size.
  function drift(elapsed) {
    const wanted = (element.dataset.state === "press" ? PUFF.press : PUFF.idle) * (element.dataset.down === "true" ? PUFF.down : 1);
    puff = still ? wanted : puff + (wanted - puff) * ease(elapsed, PUFF_MS);
    const column = Math.round(x / GRID_PITCH);
    const row = Math.round(y / GRID_PITCH);
    grid.element.style.transform = `translate3d(${column * GRID_PITCH}px, ${row * GRID_PITCH}px, 0)`;
    for (const dot of grid.dots) {
      const away = Math.hypot((column + dot.column) * GRID_PITCH - x, (row + dot.row) * GRID_PITCH - y);
      const near = Math.max(0, 1 - away / puff);
      const size = Math.round(near * near * (3 - 2 * near) * 1000) / 1000;
      // Most of the grid is out of reach and stays at nothing: only touch the dots that change.
      if (size === dot.size) continue;
      dot.size = size;
      dot.element.style.transform = `scale(${size})`;
    }
    return Math.abs(wanted - puff) > 0.05;
  }

  function frame(now) {
    raf = 0;
    const elapsed = Math.min(Math.max(now - frameAt, 1), 50);
    frameAt = now;
    // The thing it was over may have been taken off the page since.
    if (target instanceof Element && !target.isConnected) target = document.elementFromPoint(x, y);
    element.dataset.state = stateOf(target);
    if (drift(elapsed)) raf = requestAnimationFrame(frame);
  }

  const redraw = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };

  // The normal cursor is hidden only once this one is showing, so a failure here leaves it alone.
  function show() {
    element.dataset.shown = "true";
    document.documentElement.dataset.cursor = "on";
  }

  function hide() {
    element.dataset.shown = "false";
    document.documentElement.dataset.cursor = "off";
  }

  const lookAgain = () => {
    for (const delay of LOOK_AGAIN_MS) {
      window.setTimeout(() => {
        if (element.dataset.shown !== "true") return;
        target = document.elementFromPoint(x, y);
        redraw();
      }, delay);
    }
  };

  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") {
        hide();
        return;
      }
      x = event.clientX;
      y = event.clientY;
      target = event.target;
      show();
      redraw();
    },
    { passive: true },
  );
  window.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType !== "mouse") {
        hide();
        return;
      }
      element.dataset.down = "true";
      redraw();
    },
    { passive: true },
  );
  const release = () => {
    element.dataset.down = "false";
    redraw();
    lookAgain();
  };
  window.addEventListener("pointerup", release, { passive: true });
  window.addEventListener("pointercancel", release, { passive: true });
  window.addEventListener("keyup", lookAgain, { passive: true });
  document.documentElement.addEventListener("pointerleave", hide);

  document.body.append(element);
  return { element };
}
