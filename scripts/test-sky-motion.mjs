import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { entries } from "../sky/src/content.js";
import { blinkShape, frameCount, motionFrame, splitPlane } from "../sky/src/sky/logo-motion.js";

test("the portfolio keeps its transparent plane across all pages and projects", () => {
  for (const name of ["index", "call", "gallery", "lut", "lut-thanks", "privacy", "volume", "casefile"]) {
    const html = readFileSync(new URL(`../${name}.html`, import.meta.url), "utf8");
    const icons = html.match(/<link rel="icon"[^>]+>/g);
    assert.equal(icons.length, 2);
    assert.ok(icons.every((icon) => icon.includes("/assets/images/dotted-plane")));
  }
  assert.ok(entries.every(({ work }) => !work?.favicon));
  const plane = readFileSync(new URL("../public/assets/images/dotted-plane.svg", import.meta.url), "utf8");
  assert.match(plane, /<circle /);
  assert.doesNotMatch(plane, /<rect /);
});

test("only the three projects get special motion", () => {
  assert.deepEqual(entries.filter((entry) => entry.drawing.motion).map(({ id }) => id), ["nudgy", "axiom", "terac"]);
  assert.equal(entries.find(({ id }) => id === "linkedin").work.href, "https://www.linkedin.com/in/matthew-park-487889350/");
});

test("every sampled animation frame exists, including at loop boundaries", () => {
  for (const effect of ["blink", "flight", "rise"]) {
    const seen = new Set();
    for (let time = 0; time < 10000; time += 16) seen.add(motionFrame(effect, time));
    assert.deepEqual([...seen].sort((a, b) => a - b), Array.from({ length: frameCount(effect) }, (_, i) => i));
  }
});

test("Nudgy closes both tilted eyes and reopens without moving the outline", () => {
  const width = 1024;
  const alpha = new Float32Array(width * width).fill(1);
  const eyeSamples = [417 * width + 650, 480 * width + 515];
  for (const point of eyeSamples) alpha[point] = 0;
  const shape = { width, height: width, alpha };
  for (const time of [0, 1100, 1550, 2800]) assert.equal(blinkShape(shape, motionFrame("blink", time)), shape);
  const closed = blinkShape(shape, motionFrame("blink", 1340));
  for (const point of eyeSamples) {
    assert.equal(closed.alpha[point], 1);
    assert.equal(shape.alpha[point], 0);
  }
  assert.equal(closed.alpha[512 * width + 205], 1);
});

test("Axiom's rising line stays with the circle when the plane lifts", () => {
  const alpha = new Float32Array(440 * 452);
  const tip = 94 * 440 + 341;
  const wing = 108 * 440 + 369;
  alpha[tip] = alpha[wing] = 1;
  const plane = splitPlane({ width: 440, height: 452, alpha });
  assert.deepEqual([alpha[tip], alpha[wing], plane.alpha[tip], plane.alpha[wing]], [1, 0, 0, 1]);
});
