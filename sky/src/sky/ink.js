// Turns a drawing (the plane, a word, an icon) into "ink": one coverage value per
// character cell, plus a blurred halo the clouds use to keep clear of it.
import { FIGURE, FRAMES } from "../figure/plane.js";

const HALO_RADIUS = 3;
const HALO_PASSES = 2;
const HALO_GAIN = 4;
const VISIBLE_COVERAGE = 24;
// Character cells kept clear either side of a word.
const TEXT_MARGIN = 5;

function scratch(cols, rows) {
  const canvas = document.createElement("canvas");
  canvas.width = cols;
  canvas.height = rows;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("2D canvas unavailable");
  context.fillStyle = "#fff";
  return context;
}

// Box blur, run along rows and then columns with a sliding window.
function blur(source, cols, rows) {
  let values = Float32Array.from(source, (value) => value / 255);
  let buffer = new Float32Array(values.length);
  const window = HALO_RADIUS * 2 + 1;
  const pass = (from, to, length, lines, stride, lineStride) => {
    for (let line = 0; line < lines; line++) {
      let sum = 0;
      for (let i = -HALO_RADIUS; i < length + HALO_RADIUS; i++) {
        const entering = i + HALO_RADIUS;
        const leaving = i - HALO_RADIUS - 1;
        if (entering < length) sum += from[line * lineStride + entering * stride];
        if (leaving >= 0) sum -= from[line * lineStride + leaving * stride];
        if (i >= 0 && i < length) to[line * lineStride + i * stride] = sum / window;
      }
    }
  };
  for (let n = 0; n < HALO_PASSES; n++) {
    pass(values, buffer, cols, rows, 1, cols);
    pass(buffer, values, rows, cols, cols, 1);
  }
  return Uint8Array.from(values, (value) => Math.min(255, Math.round(value * HALO_GAIN * 255)));
}

// The halo the clouds keep clear of, for a grid of coverage values.
export function haloOf(coverage, grid) {
  return blur(coverage, grid.cols, grid.rows);
}

function readInk(context, grid) {
  const pixels = context.getImageData(0, 0, grid.cols, grid.rows).data;
  const coverage = new Uint8Array(grid.cols * grid.rows);
  for (let i = 0; i < coverage.length; i++) coverage[i] = pixels[i * 4 + 3];
  return { coverage, halo: haloOf(coverage, grid) };
}

// box: { cx, cy, h } in cells: centre and height of the drawing.
export function figureInk(grid, box) {
  const scale = box.h / FIGURE.height;
  const left = box.cx - (FIGURE.width * scale) / 2;
  const top = box.cy - (FIGURE.height * scale) / 2;
  return FRAMES.map((frame) => {
    const context = scratch(grid.cols, grid.rows);
    for (const bar of frame.bars) {
      const length = Math.max(bar.to - bar.from, FIGURE.barHeight) * scale;
      const height = FIGURE.barHeight * scale;
      context.globalAlpha = bar.level;
      context.beginPath();
      context.roundRect(
        left + bar.from * scale,
        top + (bar.row * FIGURE.rowPitch + frame.lift) * scale,
        length,
        height,
        height / 2,
      );
      context.fill();
    }
    return readInk(context, grid);
  });
}

export function textInk(grid, box, text, fontFamily) {
  const context = scratch(grid.cols, grid.rows);
  const setSize = (size) => {
    context.font = `500 ${size}px ${fontFamily}`;
    return context.measureText(text);
  };
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  const size = box.h / 0.72;
  let metrics = setSize(size);
  // A long word on a narrow screen is set smaller, so it never runs off the sides.
  const room = (box.room ?? grid.cols) - TEXT_MARGIN * 2;
  if (metrics.width > room) metrics = setSize((size * room) / metrics.width);
  context.fillText(text, box.cx, box.cy + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
  return readInk(context, grid);
}

export function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = source;
  });
}

// An icon becomes ink by brightness: light areas print heavy characters, dark ones light.
export async function iconInk(grid, box, source) {
  const image = await loadImage(source);
  const size = Math.round(box.h);
  const tile = scratch(size, size);
  tile.beginPath();
  tile.roundRect(0, 0, size, size, size * 0.23);
  tile.clip();
  tile.drawImage(image, 0, 0, size, size);

  const data = tile.getImageData(0, 0, size, size);
  const pixels = data.data;
  const luminance = new Float32Array(size * size);
  let darkest = 1;
  let lightest = 0;
  for (let i = 0; i < luminance.length; i++) {
    luminance[i] = (0.2126 * pixels[i * 4] + 0.7152 * pixels[i * 4 + 1] + 0.0722 * pixels[i * 4 + 2]) / 255;
    if (pixels[i * 4 + 3] > 200) {
      darkest = Math.min(darkest, luminance[i]);
      lightest = Math.max(lightest, luminance[i]);
    }
  }
  const range = Math.max(0.2, lightest - darkest);
  for (let i = 0; i < luminance.length; i++) {
    const alpha = pixels[i * 4 + 3] / 255;
    const tone = Math.min(1, Math.max(0, (luminance[i] - darkest) / range));
    pixels[i * 4] = pixels[i * 4 + 1] = pixels[i * 4 + 2] = 255;
    pixels[i * 4 + 3] = Math.round(alpha * (0.1 + 0.9 * Math.pow(tone, 1.8)) * 255);
  }

  const context = scratch(grid.cols, grid.rows);
  context.putImageData(data, Math.round(box.cx - size / 2), Math.round(box.cy - size / 2));
  return readInk(context, grid);
}

// The CSS-pixel rectangle the ink occupies, across all of its frames.
export function inkBounds(ink, grid, cellCss) {
  let left = Infinity;
  let top = Infinity;
  let right = -1;
  let bottom = -1;
  for (const frame of Array.isArray(ink) ? ink : [ink]) {
    for (let i = 0; i < frame.coverage.length; i++) {
      if (frame.coverage[i] < VISIBLE_COVERAGE) continue;
      const col = i % grid.cols;
      const row = (i / grid.cols) | 0;
      if (col < left) left = col;
      if (col > right) right = col;
      if (row < top) top = row;
      if (row > bottom) bottom = row;
    }
  }
  if (right < 0) return null;
  return { left: left * cellCss, top: top * cellCss, right: (right + 1) * cellCss, bottom: (bottom + 1) * cellCss };
}
