// What the say-hello box shows while a message is on its way: the paper plane in the middle of
// a few drawn guide lines, with a line of words under it. When the message has gone, the lines
// open out and the plane flies off.
// The lines are a blueprint: construction circles, a crosshair and a ground line.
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

// The plane on a drawing board.
const blueprint = () => [
  circle(42, "2 5", { turn: "slow", delay: 0.05 }),
  circle(29, "4 4", { turn: "back", delay: 0.12 }),
  circle(20, "3 4", { x: 61, y: 46, faint: true, delay: 0.2 }),
  circle(20, "3 4", { x: 99, y: 46, faint: true, delay: 0.26 }),
  line(80, 4, 80, 100, { dash: "3 4", delay: 0.3 }),
  line(26, 52, 134, 52, { dash: "3 4", delay: 0.34 }),
  line(34, 76, 126, 76, { solid: true, delay: 0.4 }),
];

export function createSending({ text }) {
  const figure = createFigure({ playing: true, step: 40, label: text });
  const guides = svg("svg", { class: "sending__guides", viewBox: "0 0 160 104", fill: "none", "aria-hidden": "true" }, blueprint());
  const element = el("div", { class: "sending", role: "status" }, [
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
