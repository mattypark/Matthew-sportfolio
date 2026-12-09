// What the say-hello box shows while a message is on its way: the paper plane in the middle of
// a few drawn guide lines, with a line of words under it. When the message has gone, the lines
// open out and the plane flies off.
// Two looks exist while Matthew picks one: A is a blueprint (construction circles, a crosshair,
// a ground line); ?send=b is rings that turn around the plane while it draws itself in.
import { createFigure } from "../figure/logo.js";
import { el, reducedMotion, svg } from "./dom.js";

// Long enough to see, even when the server answers at once.
export const MIN_SENDING_MS = 1800;
const LEAVE_MS = 520;
const CENTRE = { x: 80, y: 52 };

const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

const circle = (radius, dash, { x = CENTRE.x, y = CENTRE.y, turn = null, faint = false, delay = 0 } = {}) =>
  svg("circle", {
    class: ["sending__guide", turn && `sending__guide--${turn}`, faint && "sending__guide--faint"].filter(Boolean).join(" "),
    cx: x,
    cy: y,
    r: radius,
    "stroke-dasharray": dash,
    style: { animationDelay: `${delay}s` },
  });

const line = (x1, y1, x2, y2, { dash = null, solid = false, delay = 0 } = {}) =>
  svg("line", {
    class: solid ? "sending__guide sending__guide--solid" : "sending__guide sending__guide--faint",
    x1,
    y1,
    x2,
    y2,
    "stroke-dasharray": dash,
    style: { animationDelay: `${delay}s` },
  });

// A: the plane on a drawing board.
const blueprint = () => [
  circle(42, "2 5", { turn: "slow", delay: 0.05 }),
  circle(29, "4 4", { turn: "back", delay: 0.12 }),
  circle(20, "3 4", { x: 61, y: 46, faint: true, delay: 0.2 }),
  circle(20, "3 4", { x: 99, y: 46, faint: true, delay: 0.26 }),
  line(80, 4, 80, 100, { dash: "3 4", delay: 0.3 }),
  line(26, 52, 134, 52, { dash: "3 4", delay: 0.34 }),
  line(34, 76, 126, 76, { solid: true, delay: 0.4 }),
];

// B: rings turning at their own speeds, and one bold arc going round.
const rings = () => [
  circle(46, "1 7", { turn: "slow", delay: 0.05 }),
  circle(37, "11 8", { turn: "back", delay: 0.12 }),
  circle(28, "4 6", { turn: "slow", delay: 0.2 }),
  svg("path", { class: "sending__guide sending__arc", d: "M 53.7 61.6 A 28 28 0 0 0 106.3 61.6", style: { animationDelay: "0.26s" } }),
];

export function createSending({ text, look = "a" }) {
  const figure = createFigure({ playing: true, step: 40, label: text });
  const guides = svg("svg", { class: "sending__guides", viewBox: "0 0 160 104", fill: "none", "aria-hidden": "true" }, look === "b" ? rings() : blueprint());
  const element = el("div", { class: "sending", "data-look": look, role: "status" }, [
    el("div", { class: "sending__art" }, [guides, el("span", { class: "sending__plane" }, figure.element)]),
    el("p", { class: "sending__text shimmer", text }),
  ]);

  return {
    element,
    // The message has gone: let the plane leave before the box says so.
    async finish() {
      figure.stop();
      if (reducedMotion()) return;
      element.dataset.done = "true";
      await wait(LEAVE_MS);
    },
  };
}
