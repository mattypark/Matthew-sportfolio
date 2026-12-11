// The site's own cursor, for a mouse or trackpad only; a finger never sees it.
// Three looks exist until Matthew picks: a soft dot that opens into a ring over things to press
// (a), the paper plane turning to face where it is going (b), and a small halftone cloud that
// slides through a grid of dots the way the clouds in the sky do (c). Add ?cursor=b or ?cursor=c
// to the address to see the others, ?cursor=off for the normal cursor.
// Text fields keep the text cursor and the ball keeps its hand (cursor.css).
import { el, hoverPointer, reducedMotion, svg } from "./dom.js";

const PRESSABLE = "a[href], button:not(:disabled), [role='button'], summary";
const TEXT = "input, textarea, [contenteditable='true']";
const OWN_CURSOR = ".ball";

// The plane as plane.js draws it at rest: it points right and a little up, and its nose is
// the hotspot.
const PLANE = {
  width: 340,
  height: 190,
  nose: { x: 336, y: 10 },
  facets: [
    { points: "336,10 4,84 118,106", opacity: 1 },
    { points: "336,10 118,106 154,184", opacity: 0.64 },
    { points: "118,106 110,158 136,145", opacity: 0.4 },
  ],
};
// From the wing tip to the nose.
const PLANE_HEADING = Math.atan2(10 - 84, 336 - 4);
const PLANE_WIDTH = 30;
// Up and to the left, where an arrow cursor points.
const REST_HEADING = (-135 * Math.PI) / 180;
const TURN_MS = 110;
const ROLL_MS = 80;
const SPEED_MS = 60;
// Slower than this (px per ms) the pointer counts as resting, and the plane keeps its heading.
const MOVING = 0.04;
// It rolls over only once it is clearly heading the other way, so straight up does not flicker.
const ROLL_MARGIN = 0.2;
const TRAIL = [
  { size: 4, lag: 60, strength: 0.75 },
  { size: 3, lag: 110, strength: 0.5 },
  { size: 2, lag: 160, strength: 0.3 },
];
const FULL_TRAIL_SPEED = 1.2;
const IDLE_MS = 900;
// What is under a resting pointer can change without it moving (a press swaps the menu, a key
// moves to another entry), so the cursor looks again this long after a press or a key.
const LOOK_AGAIN_MS = [80, 500];

// The halftone cloud: dots on a grid fixed to the screen, each as big as it is near the pointer.
const GRID_PITCH = 8;
// Dots each side of the one nearest the pointer.
const GRID_REACH = 3;
// How far from the pointer a dot still shows (px): at rest, over something to press, pressed.
const PUFF = { idle: 15, press: 25, down: 0.72 };
const PUFF_MS = 90;

export function cursorLook() {
  const asked = new URLSearchParams(window.location.search).get("cursor");
  return ["b", "c", "off"].includes(asked) ? asked : "a";
}

function planeMark() {
  const scale = PLANE_WIDTH / PLANE.width;
  const nose = { x: PLANE.nose.x * scale, y: PLANE.nose.y * scale };
  const drawing = svg(
    "svg",
    { class: "cursor__mark", width: PLANE_WIDTH, height: PLANE.height * scale, viewBox: `0 0 ${PLANE.width} ${PLANE.height}`, fill: "currentColor" },
    PLANE.facets.map((facet) => svg("polygon", { points: facet.points, "fill-opacity": facet.opacity })),
  );
  // Sits so the nose is on the pointer, and turns about the nose.
  return el(
    "div",
    {
      class: "cursor__turn",
      style: { left: `${-nose.x}px`, top: `${-nose.y}px`, transformOrigin: `${nose.x}px ${nose.y}px` },
    },
    drawing,
  );
}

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

const shortestTurn = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const ease = (elapsed, duration) => 1 - Math.exp(-elapsed / duration);

export function createCursor({ app }) {
  const look = cursorLook();
  if (look === "off" || !hoverPointer()) return null;

  const still = reducedMotion();
  const turn = look === "b" ? planeMark() : null;
  const dots = look === "b" && !still ? TRAIL.map((dot) => ({ ...dot, x: 0, y: 0, element: el("span", { class: "cursor__trail", style: { width: `${dot.size}px`, height: `${dot.size}px` } }) })) : [];
  const grid = look === "c" ? dotGrid() : null;
  const pointer = el("div", { class: "cursor__pointer" }, [
    look === "b" && el("span", { class: "cursor__ring" }),
    turn ?? (look === "a" && el("span", { class: "cursor__mark" })),
  ]);
  const element = el("div", { class: "cursor", "data-look": look, "data-state": "idle", "data-shown": "false", "data-down": "false", "aria-hidden": "true" }, [
    dots.map((dot) => dot.element),
    grid?.element,
    pointer,
  ]);

  let x = 0;
  let y = 0;
  let lastX = 0;
  let lastY = 0;
  let speedX = 0;
  let speedY = 0;
  let heading = REST_HEADING;
  let roll = -1;
  let rollWanted = -1;
  let puff = PUFF.idle;
  let target = null;
  let movedAt = 0;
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

  function placePlane() {
    turn.style.transform = `rotate(${(heading - roll * PLANE_HEADING).toFixed(4)}rad) scaleY(${roll.toFixed(3)})`;
  }

  function fly(elapsed) {
    speedX += ((x - lastX) / elapsed - speedX) * ease(elapsed, SPEED_MS);
    speedY += ((y - lastY) / elapsed - speedY) * ease(elapsed, SPEED_MS);
    const speed = Math.hypot(speedX, speedY);
    if (speed > MOVING) {
      const wanted = Math.atan2(speedY, speedX);
      heading += shortestTurn(wanted - heading) * ease(elapsed, TURN_MS);
      if (Math.abs(Math.cos(wanted)) > ROLL_MARGIN) rollWanted = Math.cos(wanted) < 0 ? -1 : 1;
    }
    roll += (rollWanted - roll) * ease(elapsed, ROLL_MS);
    placePlane();

    let leadX = x;
    let leadY = y;
    for (const dot of dots) {
      dot.x += (leadX - dot.x) * ease(elapsed, dot.lag);
      dot.y += (leadY - dot.y) * ease(elapsed, dot.lag);
      dot.element.style.transform = `translate3d(${dot.x.toFixed(1)}px, ${dot.y.toFixed(1)}px, 0)`;
      dot.element.style.opacity = (Math.min(1, speed / FULL_TRAIL_SPEED) * dot.strength).toFixed(3);
      leadX = dot.x;
      leadY = dot.y;
    }
  }

  // The cloud is not moved: the grid stays where it is on the screen, and the dots around the
  // pointer swell and shrink as it passes. Returns whether it is still changing size.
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
    // The pointer itself is never eased: it is where the mouse is, this frame.
    pointer.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    // The thing it was over may have been taken off the page since.
    if (target instanceof Element && !target.isConnected) target = document.elementFromPoint(x, y);
    element.dataset.state = stateOf(target);
    if (turn && !still) {
      fly(elapsed);
      lastX = x;
      lastY = y;
      if (now - movedAt < IDLE_MS) raf = requestAnimationFrame(frame);
    }
    if (grid && drift(elapsed)) raf = requestAnimationFrame(frame);
  }

  function show() {
    if (element.dataset.shown === "true") return;
    element.dataset.shown = "true";
    document.documentElement.dataset.cursor = "on";
    // Arriving is not a movement: no turn and no trail from wherever it was last.
    lastX = x;
    lastY = y;
    for (const dot of dots) {
      dot.x = x;
      dot.y = y;
    }
  }

  function hide() {
    element.dataset.shown = "false";
    document.documentElement.dataset.cursor = "off";
  }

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
      movedAt = performance.now();
      show();
      if (!raf) {
        if (movedAt - frameAt > 50) frameAt = movedAt;
        raf = requestAnimationFrame(frame);
      }
    },
    { passive: true },
  );
  const redraw = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };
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
  const lookAgain = () => {
    for (const delay of LOOK_AGAIN_MS) {
      window.setTimeout(() => {
        if (element.dataset.shown !== "true") return;
        target = document.elementFromPoint(x, y);
        redraw();
      }, delay);
    }
  };
  const release = () => {
    element.dataset.down = "false";
    redraw();
    lookAgain();
  };
  window.addEventListener("pointerup", release, { passive: true });
  window.addEventListener("pointercancel", release, { passive: true });
  window.addEventListener("keyup", lookAgain, { passive: true });
  document.documentElement.addEventListener("pointerleave", hide);

  if (turn) placePlane();
  document.body.append(element);
  return { element };
}
