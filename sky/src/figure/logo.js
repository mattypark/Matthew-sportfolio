// The paper plane as an inline SVG. It can sit still, fly while `playing`, and settles
// back on its first frame when asked to stop.
import { FIGURE_LEVELS, FIGURE_VIEWBOX, FRAMES, barsPath } from "./plane.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function createFigure({ playing = false, step = 40, label = "Paper plane" } = {}) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", FIGURE_VIEWBOX);
  svg.setAttribute("fill", "currentColor");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", label);

  const group = document.createElementNS(SVG_NS, "g");
  const paths = FIGURE_LEVELS.map((level) => {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("fill-opacity", String(level));
    group.append(path);
    return { level, path };
  });
  svg.append(group);

  let frame = 0;
  let wanted = playing;
  let running = false;
  let raf = 0;
  let last = 0;
  let carried = 0;

  const draw = () => {
    for (const { level, path } of paths) path.setAttribute("d", barsPath(FRAMES[frame], level));
    group.setAttribute("transform", `translate(0 ${FRAMES[frame].lift.toFixed(2)})`);
  };

  const tick = (now) => {
    if (!running) return;
    const delta = last ? Math.min(now - last, 100) : 0;
    last = now;
    carried += delta;
    while (carried >= step) {
      carried -= step;
      // Asked to stop: keep flying until the loop comes round, then rest.
      if (!wanted && frame === 0) {
        running = false;
        draw();
        return;
      }
      frame = (frame + 1) % FRAMES.length;
    }
    draw();
    raf = requestAnimationFrame(tick);
  };

  const start = () => {
    if (running || reducedMotion() || document.hidden) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(tick);
  };

  draw();
  if (wanted) start();

  return {
    element: svg,
    play() {
      wanted = true;
      start();
    },
    stop() {
      wanted = false;
    },
    destroy() {
      running = false;
      cancelAnimationFrame(raf);
    },
  };
}
