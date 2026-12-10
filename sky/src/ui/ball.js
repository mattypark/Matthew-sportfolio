// The tennis ball in the grass. It moves under gravity: up, down, a squash on landing, a
// smaller bounce, and again until it rests. Its shadow stays on the ground and tightens as it rises.
// Hover or press it and it hops. It can also be picked up, dropped and tossed; left where it
// landed, it rolls slowly back to its place in the middle.
import { el, reducedMotion } from "./dom.js";

// Slower than a real ball at this size, so each bounce can be read.
const GRAVITY = 1300; // px/s²
const LAUNCH_SPEED = 380; // px/s, straight up
const RESTITUTION = 0.55; // how much speed survives a landing
const REST_SPEED = 45; // px/s: a landing slower than this ends the bounce
const MAX_SQUASH = 0.24;
const SQUASH_FADE_MS = 90;
const MAX_STEP_S = 1 / 30;
const RADIUS = 15;
const SHADOW_REACH = 70; // px of height over which the shadow shrinks

// Carrying and tossing.
const GRASS_DRAG = 520; // px/s² taken off a rolling ball
const LANDING_GRIP = 0.72; // sideways speed kept on each landing
const WALL_BOUNCE = 0.4;
const MAX_THROW = 900; // px/s
const MAX_LIFT = 320; // px above the grass the ball can be carried
const DRAG_SLOP = 4; // px of movement before a press counts as a drag
const WALL_GAP = 16;

// Rolling home once it has been left alone.
const HOME_WAIT_MS = 1600;
const HOME_SPEED = 46; // px/s at most: a slow roll
const HOME_EASE = 1.4; // per second: how the roll slows as it nears its place
const HOME_NEAR = 0.5; // px

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createBall({ sound }) {
  const shadow = el("span", { class: "ball__shadow", "aria-hidden": "true" });
  const ball = el("button", { type: "button", class: "ball", "aria-label": "Tennis ball" });
  const lift = el("span", { class: "ball__lift" }, ball);
  // A drag on the ball must not also swipe the index (see ownsScroll in input.js).
  const element = el("span", { class: "ball-spot", "data-state": "rest", "data-home": "true", "data-own-scroll": "always" }, [shadow, lift]);

  let x = 0;
  let height = 0;
  let speedX = 0;
  let speedUp = 0;
  let squash = 0;
  let angle = 0;
  let grounded = true;
  let held = false;
  let running = false;
  let last = 0;
  let walls = { min: -Infinity, max: Infinity };
  let grab = null;
  let trail = [];
  let dragged = false;
  let homing = false;
  let homeTimer = 0;

  const pan = () => {
    const rect = element.getBoundingClientRect();
    return ((rect.left + rect.width / 2 + x) / window.innerWidth) * 2 - 1;
  };

  function draw() {
    const stretch = grounded || held ? 0 : Math.min(0.05, Math.abs(speedUp) / 9000);
    const wide = 1 + squash * 0.6 - stretch * 0.5;
    const tall = 1 - squash + stretch;
    lift.style.transform = `translate3d(${x.toFixed(2)}px, ${(-height).toFixed(2)}px, 0) scale(${wide.toFixed(4)}, ${tall.toFixed(4)})`;
    ball.style.transform = `rotate(${angle.toFixed(4)}rad)`;
    const lifted = Math.min(1, height / SHADOW_REACH);
    shadow.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0) scale(${(1 - lifted * 0.5).toFixed(4)})`;
    shadow.style.opacity = (1 - lifted * 0.65).toFixed(3);
    element.dataset.state = held ? "held" : grounded && Math.abs(speedX) < 1 && !homing ? "rest" : "air";
    element.dataset.home = String(Math.abs(x) < HOME_NEAR);
  }

  function land() {
    const impact = -speedUp;
    height = 0;
    speedX *= LANDING_GRIP;
    squash = Math.min(MAX_SQUASH, impact / 1500);
    sound.thump(pan(), impact / LAUNCH_SPEED);
    if (impact * RESTITUTION < REST_SPEED) {
      speedUp = 0;
      grounded = true;
    } else {
      speedUp = impact * RESTITUTION;
    }
  }

  // A slow roll back to the middle: steady at first, easing off as it arrives.
  function rollHome(seconds) {
    const speed = Math.min(HOME_SPEED, Math.abs(x) * HOME_EASE + 6);
    const moved = Math.min(Math.abs(x), speed * seconds);
    x -= Math.sign(x) * moved;
    if (Math.abs(x) < HOME_NEAR) {
      x = 0;
      homing = false;
    }
  }

  function step(seconds) {
    const before = x;
    if (homing) {
      rollHome(seconds);
      angle += (x - before) / RADIUS;
      return;
    }
    if (!grounded) {
      speedUp -= GRAVITY * seconds;
      height += speedUp * seconds;
      if (height <= 0 && speedUp < 0) land();
    } else if (speedX !== 0) {
      const slowed = Math.abs(speedX) - GRASS_DRAG * seconds;
      speedX = slowed > 0 ? Math.sign(speedX) * slowed : 0;
    }
    x += speedX * seconds;
    if (x < walls.min || x > walls.max) {
      x = clamp(x, walls.min, walls.max);
      speedX *= -WALL_BOUNCE;
    }
    angle += (x - before) / RADIUS;
    squash *= Math.exp((-seconds * 1000) / SQUASH_FADE_MS);
  }

  function frame(now) {
    if (!running) return;
    const seconds = last ? Math.min((now - last) / 1000, MAX_STEP_S) : 0;
    last = now;
    if (!held) step(seconds);
    draw();
    if (!held && !homing && grounded && Math.abs(speedX) < 4 && squash < 0.004) {
      speedX = 0;
      squash = 0;
      running = false;
      draw();
      waitThenRollHome();
      return;
    }
    requestAnimationFrame(frame);
  }

  // Left away from its place and untouched for a moment, the ball goes back.
  function waitThenRollHome() {
    window.clearTimeout(homeTimer);
    if (Math.abs(x) < HOME_NEAR || reducedMotion()) return;
    homeTimer = window.setTimeout(() => {
      if (held || !grounded || running) return;
      homing = true;
      run();
    }, HOME_WAIT_MS);
  }

  function run() {
    if (running) return;
    running = true;
    last = 0;
    requestAnimationFrame(frame);
  }

  function hop() {
    if (reducedMotion() || held || !grounded) return;
    window.clearTimeout(homeTimer);
    homing = false;
    grounded = false;
    speedUp = LAUNCH_SPEED;
    run();
  }

  // ---- Pick it up, drop it, toss it ---------------------------------------------------

  // The chat and the cards beside the ball are walls; so are the screen's edges.
  function measureWalls() {
    const spot = element.getBoundingClientRect();
    const centre = spot.left + spot.width / 2;
    let min = WALL_GAP + RADIUS - centre;
    let max = window.innerWidth - WALL_GAP - RADIUS - centre;
    for (const node of document.querySelectorAll(".hello__card, .person")) {
      const rect = node.getBoundingClientRect();
      if (rect.top > spot.bottom || rect.bottom < spot.top) continue;
      if (rect.right < centre) min = Math.max(min, rect.right + WALL_GAP + RADIUS - centre);
      if (rect.left > centre) max = Math.min(max, rect.left - WALL_GAP - RADIUS - centre);
    }
    walls = { min, max };
  }

  function onPointerDown(event) {
    if (reducedMotion() || event.button > 0) return;
    window.clearTimeout(homeTimer);
    homing = false;
    measureWalls();
    ball.setPointerCapture(event.pointerId);
    grab = { pointerX: event.clientX, pointerY: event.clientY, x, height };
    trail = [{ at: event.timeStamp, x, height }];
    dragged = false;
  }

  function onPointerMove(event) {
    if (!grab) return;
    const movedX = event.clientX - grab.pointerX;
    const movedY = event.clientY - grab.pointerY;
    if (!dragged && Math.hypot(movedX, movedY) < DRAG_SLOP) return;
    dragged = true;
    held = true;
    grounded = false;
    const before = x;
    x = clamp(grab.x + movedX, walls.min, walls.max);
    height = clamp(grab.height - movedY, 0, MAX_LIFT);
    angle += (x - before) / RADIUS;
    trail = [...trail.filter((point) => event.timeStamp - point.at < 90), { at: event.timeStamp, x, height }];
    draw();
    run();
  }

  function onPointerUp(event) {
    if (!grab) return;
    grab = null;
    if (!dragged) return;
    held = false;
    const first = trail[0];
    const seconds = Math.max((event.timeStamp - first.at) / 1000, 0.016);
    speedX = clamp((x - first.x) / seconds, -MAX_THROW, MAX_THROW);
    speedUp = clamp((height - first.height) / seconds, -MAX_THROW, MAX_THROW);
    grounded = height <= 0 && speedUp <= 0;
    if (grounded) speedUp = 0;
    run();
  }

  ball.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "touch") hop();
  });
  ball.addEventListener("click", () => {
    // The click that ends a drag is not a press.
    if (dragged) {
      dragged = false;
      return;
    }
    hop();
  });
  ball.addEventListener("pointerdown", onPointerDown);
  ball.addEventListener("pointermove", onPointerMove);
  ball.addEventListener("pointerup", onPointerUp);
  ball.addEventListener("pointercancel", onPointerUp);

  draw();
  return { element };
}
