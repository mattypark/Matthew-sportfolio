// The site's figure: a paper plane, built from horizontal rounded bars (one bar per scan line).
// The same bars draw the logo, the loader and the character figure in the sky.

export const FIGURE = {
  width: 340,
  height: 190,
  rowPitch: 10,
  barHeight: 6.2,
  frameCount: 16,
};

const ROWS = Math.floor(FIGURE.height / FIGURE.rowPitch);
const CENTRE = { x: 170, y: 95 };
const TILT_DEGREES = 3.2;
const TRAIL_SPAN = 128;

// Facets, brightest first. A brighter facet hides the ones under it.
const LEVELS = { wing: 1, underWing: 0.64, keel: 0.32, trail: 0.34 };

function rotate(point, radians) {
  const dx = point.x - CENTRE.x;
  const dy = point.y - CENTRE.y;
  return {
    x: CENTRE.x + dx * Math.cos(radians) - dy * Math.sin(radians),
    y: CENTRE.y + dx * Math.sin(radians) + dy * Math.cos(radians),
  };
}

function facetsAt(phase) {
  const tilt = (TILT_DEGREES * Math.PI) / 180 * Math.sin(phase);
  const flex = Math.sin(phase + 0.6);
  // Seen from the side and a little above: one wing reaching back to the left,
  // the other folded under, with a notch between them where the paper creases.
  const nose = { x: 336, y: 10 };
  const wingTip = { x: 4, y: 84 + 7 * flex };
  const fold = { x: 118, y: 106 };
  const underTip = { x: 154 + 5 * Math.sin(phase + 2), y: 184 };
  const keelTip = { x: 110 + 4 * Math.sin(phase + 1.2), y: 158 };
  const keelJoin = {
    x: fold.x + (underTip.x - fold.x) * 0.5,
    y: fold.y + (underTip.y - fold.y) * 0.5,
  };
  const turn = (points) => points.map((point) => rotate(point, tilt));
  return [
    { level: LEVELS.wing, points: turn([nose, wingTip, fold]) },
    { level: LEVELS.underWing, points: turn([nose, fold, underTip]) },
    { level: LEVELS.keel, points: turn([fold, keelTip, keelJoin]) },
  ];
}

// Where a horizontal line crosses a convex polygon: one [x0, x1] span, or null.
function spanAt(points, y) {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
      const x = a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x);
      min = Math.min(min, x);
      max = Math.max(max, x);
    }
  }
  return max > min ? [min, max] : null;
}

// Removes the already-covered stretches from a span.
function uncovered(span, covered) {
  let pieces = [span];
  for (const [from, to] of covered) {
    pieces = pieces.flatMap(([start, end]) => {
      if (to <= start || from >= end) return [[start, end]];
      const kept = [];
      if (from > start) kept.push([start, from]);
      if (to < end) kept.push([to, end]);
      return kept;
    });
  }
  return pieces;
}

function trailBars(frame) {
  const bars = [];
  const rows = [13, 15, 17];
  rows.forEach((row, index) => {
    const head = 96 - ((frame * 8 + index * 43) % TRAIL_SPAN);
    const length = 34 - index * 8;
    const from = Math.max(0, head - length);
    if (head - from > 6) bars.push({ row, from, to: head, level: LEVELS.trail });
  });
  return bars;
}

function buildFrame(frame) {
  const phase = (frame / FIGURE.frameCount) * Math.PI * 2;
  const facets = facetsAt(phase);
  const bars = [];
  for (let row = 0; row < ROWS; row++) {
    const y = row * FIGURE.rowPitch + FIGURE.barHeight / 2;
    const covered = [];
    for (const facet of facets) {
      const span = spanAt(facet.points, y);
      if (!span) continue;
      for (const [from, to] of uncovered(span, covered)) {
        if (to - from >= 3) bars.push({ row, from, to, level: facet.level });
      }
      covered.push(span);
    }
  }
  return {
    bars: [...bars, ...trailBars(frame)],
    // A slow rise and fall, so the plane rides the air.
    lift: 3.5 * (1 - Math.cos(phase)),
  };
}

export const FRAMES = Array.from({ length: FIGURE.frameCount }, (_, frame) => buildFrame(frame));

export const FIGURE_LEVELS = Object.values(LEVELS);

// One SVG path for every bar of a frame that has the given brightness.
export function barsPath(frame, level) {
  const radius = FIGURE.barHeight / 2;
  return frame.bars
    .filter((bar) => bar.level === level)
    .map((bar) => {
      const length = Math.max(bar.to - bar.from, FIGURE.barHeight) - FIGURE.barHeight;
      const x = (bar.from + radius).toFixed(2);
      const y = bar.row * FIGURE.rowPitch;
      return (
        `M${x} ${y}h${length.toFixed(2)}a${radius} ${radius} 0 0 1 0 ${FIGURE.barHeight}` +
        `h${(-length).toFixed(2)}a${radius} ${radius} 0 0 1 0 ${-FIGURE.barHeight}z`
      );
    })
    .join("");
}

export const FIGURE_VIEWBOX = `-4 -12 ${FIGURE.width + 8} ${FIGURE.height + 24}`;
