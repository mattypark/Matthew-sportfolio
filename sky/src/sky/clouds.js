// The cloud field: drifting layered noise, thresholded into soft-edged shapes.
// One value per cloud dot, 0 (clear sky) to 255 (a full dot).

const OCTAVES = 5;
const DRIFT_PER_SECOND = 0.045;
const SCALE_X = 0.045;
const SCALE_Y = 0.08;
const EDGE_SOFTNESS = 0.24;
const COVER = { desktop: 0.545, phone: 0.585 };
// Before the intro the threshold sits this much higher, so the sky starts almost empty.
const INTRO_LIFT = 0.36;

function latticeValue(x, y) {
  let h = Math.imul(x, 0x1b873593) ^ Math.imul(y, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h ^= h >>> 13;
  return (h >>> 0) / 0xffffffff;
}

function valueNoise(x, y) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const top = latticeValue(x0, y0) + (latticeValue(x0 + 1, y0) - latticeValue(x0, y0)) * sx;
  const bottom = latticeValue(x0, y0 + 1) + (latticeValue(x0 + 1, y0 + 1) - latticeValue(x0, y0 + 1)) * sx;
  return top + (bottom - top) * sy;
}

function layeredNoise(x, y) {
  let sum = 0;
  let amplitude = 0.5;
  for (let octave = 0; octave < OCTAVES; octave++) {
    sum += amplitude * valueNoise(x, y);
    x = x * 2.03 + 17.3;
    y = y * 2.03 + 9.1;
    amplitude *= 0.5;
  }
  return sum;
}

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2);

/**
 * @param {Uint8Array} field   cols * rows, written in place
 * @param {object} options
 * @param {number} options.seconds  time since start (drives the drift)
 * @param {number} options.intro    0..1 progress of the opening reveal
 * @param {Float32Array} options.clear  0..1 per dot: how strongly the dot must stay empty
 */
export function fillClouds(field, { cols, rows, seconds, intro, phone, clear }) {
  const threshold = (phone ? COVER.phone : COVER.desktop) + (1 - easeInOutCubic(intro)) * INTRO_LIFT;
  for (let row = 0; row < rows; row++) {
    // A little more cloud toward the bottom of the screen.
    const lean = (row / rows - 0.5) * 0.1;
    for (let col = 0; col < cols; col++) {
      const noise = layeredNoise(col * SCALE_X + seconds * DRIFT_PER_SECOND, row * SCALE_Y + 3.1) + lean;
      const density = Math.min(1, Math.max(0, (noise - threshold) / EDGE_SOFTNESS));
      const index = row * cols + col;
      field[index] = Math.round(255 * density * (1 - clear[index]));
    }
  }
}

/**
 * Builds the keep-clear map: clouds part around interface elements and the figure.
 * Each zone is a rectangle in CSS pixels plus padding and a feathered edge.
 */
export function clearMap(cols, rows, zones) {
  const map = new Float32Array(cols * rows);
  const dot = window.innerWidth / cols || 12;
  for (const { rect, padding, feather } of zones) {
    const reach = padding + feather;
    const colFrom = Math.max(0, Math.floor((rect.left - reach) / dot));
    const colTo = Math.min(cols - 1, Math.ceil((rect.right + reach) / dot));
    const rowFrom = Math.max(0, Math.floor((rect.top - reach) / dot));
    const rowTo = Math.min(rows - 1, Math.ceil((rect.bottom + reach) / dot));
    for (let row = rowFrom; row <= rowTo; row++) {
      for (let col = colFrom; col <= colTo; col++) {
        const x = (col + 0.5) * dot;
        const y = (row + 0.5) * dot;
        const dx = Math.max(rect.left - padding - x, 0, x - rect.right - padding);
        const dy = Math.max(rect.top - padding - y, 0, y - rect.bottom - padding);
        const strength = 1 - Math.min(1, Math.hypot(dx, dy) / feather);
        const index = row * cols + col;
        if (strength > map[index]) map[index] = strength;
      }
    }
  }
  return map;
}
