// The field on the hello screen, painted once onto a canvas: no photo needed.
// Far grass is short and tight at the top; near grass is long and loose at the bottom.
import { el } from "./dom.js";

const SEED = 20261204;
const TONES = ["#3f6f25", "#4a7d2b", "#568a33", "#62963a", "#70a343", "#7fae4e", "#8fb95c", "#3a6522"];
const MAX_PIXEL_RATIO = 1.5;

// Small seeded generator, so the field looks the same on every visit.
function randomSource(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function paintBase(context, width, height) {
  const base = context.createLinearGradient(0, 0, 0, height);
  base.addColorStop(0, "#6f9c46");
  base.addColorStop(0.35, "#5b8f3a");
  base.addColorStop(1, "#467a2b");
  context.fillStyle = base;
  context.fillRect(0, 0, width, height);
}

// Wide, flat patches of lighter and darker green: the unevenness of a real field.
function paintPatches(context, width, height, random) {
  const patchTones = ["rgb(40 84 24 / 0.22)", "rgb(132 170 78 / 0.2)", "rgb(170 186 96 / 0.12)", "rgb(30 70 22 / 0.18)"];
  for (let i = 0; i < 150; i++) {
    const depth = random();
    const x = random() * width;
    const y = depth * depth * height;
    const radius = (40 + random() * 160) * (0.35 + depth);
    context.save();
    context.translate(x, y);
    context.scale(1, 0.28 + depth * 0.2);
    const patch = context.createRadialGradient(0, 0, 0, 0, 0, radius);
    patch.addColorStop(0, patchTones[i % patchTones.length]);
    patch.addColorStop(1, "rgb(0 0 0 / 0)");
    context.fillStyle = patch;
    context.fillRect(-radius, -radius, radius * 2, radius * 2);
    context.restore();
  }
}

function paintBlades(context, width, height, random) {
  // One path per tone keeps this to a handful of strokes instead of tens of thousands.
  const paths = TONES.map(() => new Path2D());
  let y = 0;
  while (y < height) {
    const depth = y / height;
    const length = 2 + depth * depth * 8;
    const spacing = 1.8 + depth * 3.2;
    for (let x = -spacing; x < width + spacing; x += spacing * (0.5 + random())) {
      const baseY = y + (random() - 0.5) * spacing * 1.4;
      const lean = (random() - 0.5) * length * 0.9;
      const path = paths[Math.floor(random() * TONES.length)];
      path.moveTo(x, baseY);
      path.quadraticCurveTo(x + lean * 0.3, baseY - length * 0.6, x + lean, baseY - length * (0.7 + random() * 0.5));
    }
    y += 1.2 + depth * 2.6;
  }
  context.lineCap = "round";
  paths.forEach((path, index) => {
    context.strokeStyle = TONES[index];
    context.lineWidth = 0.8 + (index % 3) * 0.2;
    context.globalAlpha = 0.5;
    context.stroke(path);
  });
  context.globalAlpha = 1;
}

export function createGround() {
  const canvas = el("canvas", { class: "ground__canvas" });
  const element = el("div", { class: "ground", "aria-hidden": "true" }, canvas);
  let paintedFor = "";

  function paint() {
    const width = element.clientWidth;
    const height = element.clientHeight;
    if (!width || !height) return;
    const key = `${width}x${height}`;
    if (key === paintedFor) return;
    paintedFor = key;
    const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const context = canvas.getContext("2d");
    if (!context) return;
    context.scale(ratio, ratio);
    const random = randomSource(SEED);
    paintBase(context, width, height);
    paintPatches(context, width, height, random);
    paintBlades(context, width, height, random);
  }

  let timer = 0;
  window.addEventListener("resize", () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(paint, 200);
  });

  return { element, paint };
}
