// Motion is sampled in the logo's own coordinates, before the sky picks characters.
export const LOGO_FRAMES = 24;
const STEP_MS = 62;
const BLINK_START = 20;
const LIDS = [0.43, 0.9, 1, 0.85, 0.42, 0.1];
const BLINK_PERIOD = 3 * LOGO_FRAMES;

export function frameCount(motion) {
  if (motion === "blink") return LOGO_FRAMES + LIDS.length;
  if (motion === "flight") return 40;
  if (motion === "rise") return 1; // The shader animates the light, not the outline.
  return LOGO_FRAMES;
}

export function motionFrame(motion, elapsed) {
  if (motion === "blink") {
    const step = elapsed / STEP_MS % BLINK_PERIOD;
    const lid = Math.floor((step - BLINK_START) * 1.5);
    if (lid >= 0 && lid < LIDS.length) return LOGO_FRAMES + lid;
    return Math.floor(step) % LOGO_FRAMES;
  }
  return Math.floor(elapsed / STEP_MS) % frameCount(motion);
}

// Keep the bob and highlight in phase when the blink replaces a handful of open frames.
export function motionPhase(motion, frame) {
  if (motion !== "blink") return frame / frameCount(motion);
  const step = frame < LOGO_FRAMES ? frame : BLINK_START + (frame - LOGO_FRAMES) / 1.5;
  return step / LOGO_FRAMES;
}

// Invert the two rotations in Nudgy-WhiteMark.svg's eye mask. As the lids close,
// restore the missing dots, leaving a narrow slit along each eye's tilted axis.
export function blinkShape(shape, frame) {
  if (frame < LOGO_FRAMES) return shape;
  const closed = LIDS[frame - LOGO_FRAMES];
  const { width, height } = shape;
  const alpha = shape.alpha.slice();
  const angle = Math.PI / 180;
  const c = Math.cos(15 * angle), s = Math.sin(15 * angle);
  const c2 = Math.cos(10 * angle), s2 = Math.sin(10 * angle);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = (x + 0.5) * 1024 / width;
      const py = (y + 0.5) * 1024 / height;
      const dx = (px - 512) / 6.656;
      const dy = (py - 512) / 6.656;
      const u = dx * c - dy * s - 12;
      const v = dx * s + dy * c + 5;
      const ex = Math.abs(u * c2 - v * s2) - 11.25;
      const ey = u * s2 + v * c2;
      if (ex * ex + Math.max(0, Math.abs(ey) - 6.75) ** 2 > 5.35 ** 2) continue;
      const open = Math.max(0, Math.abs(ey - closed * 1.3) / (1 - 0.83 * closed) - 6.75);
      // The artwork repeats every 22 SVG units. Borrow a full dot from the cheek.
      const cheek = y + Math.round(132 * height / 1024);
      alpha[y * width + x] = ex * ex + open * open <= 5.35 ** 2 ? 0 : shape.alpha[cheek * width + x];
    }
  }
  return { width, height, alpha };
}

// The gap between the rising line and the plane runs diagonally across
// the 440 × 452 source. Separate the plane once so the disk never stretches.
export function splitPlane(shape) {
  const { width, height, alpha } = shape;
  const plane = new Float32Array(alpha.length);
  for (let y = 0; y < height; y++) {
    const edge = 278 + 0.735 * (y + 0.5) * 452 / height;
    for (let x = Math.ceil(edge * width / 440 - 0.5); x < width; x++) {
      const index = y * width + x;
      plane[index] = alpha[index];
      alpha[index] = 0;
    }
  }
  return { width, height, alpha: plane };
}
