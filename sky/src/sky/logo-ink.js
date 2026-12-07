// Turns a logo into character ink, the way the paper plane is drawn: the logo's own shape,
// with no tile behind it. Any image with transparency works; only its silhouette is read.
//
// Heavy characters sit where the shading is strongest and the edges thin out into dots,
// because each cell picks its character from how much of the shape covers it. A band of
// light crosses the logo and it bobs a little, so it stays alive like the plane does.
import { haloOf, loadImage } from "./ink.js";

const SAMPLES = 6; // silhouette samples per character cell, in each direction
const FRAME_COUNT = 24;
const BOB_CELLS = 0.5;
const MARGIN_ROWS = 1; // spare rows above and below, so the bob never clips
const TONE = { top: 1, bottom: 0.52 }; // top-left prints heaviest, bottom-right lightest
const SHEEN = { width: 0.2, gain: 0.34, from: -0.35, to: 1.35 };

// The silhouette as numbers: 0 outside the logo, 1 inside, SAMPLES values per cell each way.
function silhouette(image, cols, rows) {
  const width = cols * SAMPLES;
  const height = rows * SAMPLES;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("2D canvas unavailable");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height).data;
  const alpha = new Float32Array(width * height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[i * 4 + 3] / 255;
  return { alpha, width, height };
}

// How much of one cell the shape covers, with the shape moved down by `shift` samples.
function cellCoverage(shape, col, row, shift) {
  let sum = 0;
  for (let y = 0; y < SAMPLES; y++) {
    const sampleY = row * SAMPLES + y - shift;
    if (sampleY < 0 || sampleY >= shape.height) continue;
    const offset = sampleY * shape.width + col * SAMPLES;
    for (let x = 0; x < SAMPLES; x++) sum += shape.alpha[offset + x];
  }
  return sum / (SAMPLES * SAMPLES);
}

// box: { cx, cy, h } in cells. Returns one ink per frame, like the plane's frames.
export async function logoInk(grid, box, source) {
  const image = await loadImage(source);
  const aspect = image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : 1;
  const rows = Math.max(6, Math.round(box.h));
  const cols = Math.max(6, Math.round(box.h * aspect));
  const shape = silhouette(image, cols, rows);
  const left = Math.round(box.cx - cols / 2);
  const top = Math.round(box.cy - rows / 2);

  const frames = [];
  for (let frame = 0; frame < FRAME_COUNT; frame++) {
    const phase = (frame / FRAME_COUNT) * Math.PI * 2;
    const shift = Math.round(BOB_CELLS * 0.5 * (1 - Math.cos(phase)) * SAMPLES);
    const sheenAt = SHEEN.from + (frame / FRAME_COUNT) * (SHEEN.to - SHEEN.from);
    const coverage = new Uint8Array(grid.cols * grid.rows);

    for (let row = -MARGIN_ROWS; row < rows + MARGIN_ROWS; row++) {
      const gridRow = top + row;
      if (gridRow < 0 || gridRow >= grid.rows) continue;
      for (let col = 0; col < cols; col++) {
        const gridCol = left + col;
        if (gridCol < 0 || gridCol >= grid.cols) continue;
        const covered = cellCoverage(shape, col, row, shift);
        if (covered <= 0) continue;
        // 0 at the top-left corner of the logo, 1 at the bottom-right.
        const diagonal = ((col + 0.5) / cols + (row + 0.5) / rows) / 2;
        const shade = TONE.top + (TONE.bottom - TONE.top) * diagonal;
        const sheen = SHEEN.gain * Math.exp(-(((diagonal - sheenAt) / SHEEN.width) ** 2));
        coverage[gridRow * grid.cols + gridCol] = Math.round(255 * covered * Math.min(1, shade + sheen));
      }
    }
    frames.push({ coverage, halo: null });
  }

  // The clouds only need to know roughly where the logo is, so every frame shares one halo.
  const halo = haloOf(frames[0].coverage, grid);
  for (const frame of frames) frame.halo = halo;
  return frames;
}
