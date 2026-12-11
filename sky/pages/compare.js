// The before and after of one frame, with a line to drag between them. A mouse, a finger or a
// pen drags it; the arrow keys, Home and End move it for everyone else. On arrival it sweeps
// once, log to graded and back to the middle, so the grade shows itself before anyone touches it.
import { el, reducedMotion, svg } from "../src/ui/dom.js";

const KEY_STEP = 4;
// [milliseconds in, how much of the log frame shows]
const SWEEP = [
  [0, 100],
  [1700, 100],
  [2900, 0],
  [3900, 0],
  [4800, 50],
];

const clamp = (value) => Math.min(100, Math.max(0, value));
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

export function createCompare({ before, after, label, note }) {
  let position = 50;
  let touched = false;

  const graded = el("img", { src: after, alt: `${label}, graded`, draggable: "false", width: 1920, height: 1078, fetchpriority: "high" });
  const log = el("img", { src: before, alt: `${label}, ungraded log`, draggable: "false", width: 1920, height: 1078 });
  const line = el(
    "div",
    { class: "compare__line", role: "slider", tabindex: 0, "aria-label": `${label}, before and after`, "aria-valuemin": 0, "aria-valuemax": 100 },
    el(
      "span",
      { class: "compare__knob" },
      svg("svg", { width: 12, height: 12, viewBox: "0 0 12 12", fill: "none", stroke: "currentColor", "stroke-width": "1.5", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" }, [
        svg("path", { d: "M4.5 3 2 6l2.5 3M7.5 3 10 6l-2.5 3" }),
      ]),
    ),
  );
  const frame = el("div", { class: "compare__frame" }, [
    graded,
    log,
    el("span", { class: "compare__tag compare__tag--left", text: "Log" }),
    el("span", { class: "compare__tag compare__tag--right", text: "Graded" }),
    line,
  ]);
  const element = el("figure", { class: "compare" }, [
    frame,
    el("figcaption", { class: "compare__caption" }, [el("span", { text: label }), el("span", { text: note })]),
  ]);

  function set(next) {
    position = clamp(next);
    log.style.clipPath = `inset(0 ${100 - position}% 0 0)`;
    line.style.left = `${position}%`;
    line.setAttribute("aria-valuenow", String(Math.round(position)));
    line.setAttribute("aria-valuetext", `${Math.round(position)}% ungraded`);
  }

  const moveTo = (clientX) => {
    const { left, width } = frame.getBoundingClientRect();
    if (width) set(((clientX - left) / width) * 100);
  };

  frame.addEventListener("pointerdown", (event) => {
    touched = true;
    frame.setPointerCapture(event.pointerId);
    moveTo(event.clientX);
  });
  frame.addEventListener("pointermove", (event) => {
    if (frame.hasPointerCapture(event.pointerId)) moveTo(event.clientX);
  });
  line.addEventListener("keydown", (event) => {
    const moves = { ArrowLeft: position - KEY_STEP, ArrowRight: position + KEY_STEP, Home: 0, End: 100 };
    if (!(event.key in moves)) return;
    touched = true;
    set(moves[event.key]);
    event.preventDefault();
  });

  // A frame that will not load says so instead of showing half a comparison.
  const missing = () => frame.replaceChildren(el("p", { class: "compare__missing", text: "Frame not supplied yet" }));
  graded.addEventListener("error", missing);
  log.addEventListener("error", missing);

  set(position);
  if (!reducedMotion()) {
    const started = performance.now();
    const tick = (now) => {
      if (touched) return;
      const time = now - started;
      const next = SWEEP.findIndex(([at]) => at > time);
      if (next === -1) {
        set(50);
        return;
      }
      const [from, fromShare] = SWEEP[Math.max(0, next - 1)];
      const [to, toShare] = SWEEP[next];
      set(fromShare + (toShare - fromShare) * ease(Math.min(1, (time - from) / (to - from || 1))));
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  return { element };
}
