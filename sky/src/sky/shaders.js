// One full-screen triangle; everything is drawn in the fragment shader.
export const VERTEX = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

// Layers, back to front: sky gradient, halftone cloud dots, character "ink".
// Two grids: clouds sit on a coarse dot grid (uPitch), ink on a finer character grid (uCell).
export const FRAGMENT = `#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform float uCell;
uniform float uPitch;
uniform vec2 uInkGrid;
uniform vec2 uCloudGrid;
uniform float uCloudPhase;
uniform vec3 uRise; // top and height in pixels, then cycle phase (-1 disables)
uniform sampler2D uInk;
uniform sampler2D uCloud;
uniform sampler2D uGlyphs;
uniform float uGlyphCount;
uniform float uWipe;
uniform vec3 uSkyTop;
uniform vec3 uSkyBottom;
uniform vec3 uDotColor;
uniform vec3 uInkColor;
uniform float uHorizon;
uniform float uBand;
uniform float uSkyAlpha;
uniform vec2 uPointer;
uniform float uShine;
uniform float uShineRadius;

out vec4 fragColor;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float sampleGlyph(float index, vec2 cellUv, vec2 cellCoord) {
  vec2 uv = vec2((index + cellUv.x) / uGlyphCount, cellUv.y);
  vec2 scale = vec2(1.0 / uGlyphCount, 1.0);
  return textureGrad(uGlyphs, uv, dFdx(cellCoord) * scale, dFdy(cellCoord) * scale).r;
}

// The moment (0..1) at which a switch reaches a cell: left to right, with scatter.
float wipeMoment(vec2 cell, float columns, float seed) {
  return hash(cell + seed) * 0.7 + (cell.x / columns) * 0.3;
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  vec3 sky = mix(uSkyTop, uSkyBottom, smoothstep(0.0, 1.0, px.y / uResolution.y));

  vec2 dotCoord = px / uPitch;
  vec2 dotCell = floor(dotCoord);

  // The horizon. Below it the canvas is clear, so whatever sits behind shows through.
  // Just above it the sky breaks into characters, heavy to light, along a ragged edge.
  float ragged = (hash(vec2(dotCell.x, 3.0)) - 0.5) * 1.8 + sin(dotCell.x * 0.37) * 0.9;
  float horizon = uHorizon + ragged * uPitch;
  float rowCentre = (dotCell.y + 0.5) * uPitch;
  if (rowCentre > horizon) {
    fragColor = vec4(0.0);
    return;
  }
  float fade = clamp((rowCentre - (horizon - uBand)) / uBand, 0.0, 1.0);
  if (fade > 0.0) {
    float scatter = (hash(dotCell + 5.7) - 0.5) * 1.4;
    float index = floor((1.0 - fade) * (uGlyphCount + 1.0) + scatter) - 1.0;
    if (index < 0.0) {
      fragColor = vec4(0.0);
      return;
    }
    float glyph = sampleGlyph(min(index, uGlyphCount - 1.0), fract(dotCoord), dotCoord);
    fragColor = vec4(sky * glyph, glyph);
    return;
  }

  // The portfolio uses five sizes. The dotted mark gets continuously growing dots.
  vec2 fields = texture(uCloud, (dotCell + 0.5) / uCloudGrid).rg;
  vec4 inkAtDot = texture(uInk, ((dotCell + 0.5) * uPitch / uCell) / uInkGrid);
  float halo = uWipe >= wipeMoment(dotCell, uCloudGrid.x, 0.0) ? inkAtDot.g : inkAtDot.a;
  float level = uCloudPhase < 0.0
    ? floor(fields.r * (1.0 - halo) * 5.0 + 0.5) / 5.0
    : mix(fields.g, fields.r, uCloudPhase) * (1.0 - halo);
  float radius = 0.47 * sqrt(level);
  float soften = 0.9 / uPitch;
  float dotMask = 1.0 - smoothstep(radius - soften, radius + soften, length(fract(dotCoord) - 0.5));
  dotMask *= step(0.01, level) * 0.94;

  // Premultiplied colour. The gradient can fade out (a backdrop shows instead); dots and ink stay solid.
  vec4 color = vec4(sky * uSkyAlpha, uSkyAlpha);
  color = mix(color, vec4(uDotColor, 1.0), dotMask);

  // Ink: each cell picks a character by how much of the drawing covers it.
  vec2 inkCoord = px / uCell;
  vec2 inkCell = floor(inkCoord);
  vec4 ink = texture(uInk, (inkCell + 0.5) / uInkGrid);
  bool incoming = uWipe >= wipeMoment(inkCell, uInkGrid.x, 7.0);
  float coverage = incoming ? ink.r : ink.b;
  if (coverage > 0.07) {
    // Under the pointer the drawing catches the light: its characters print heavier,
    // and a faint glow sits behind them. The glow is measured per pixel so it has no edges.
    float lit = uShine * smoothstep(uShineRadius, 0.0, distance((inkCell + 0.5) * uCell, uPointer));
    float glow = uShine * smoothstep(uShineRadius, 0.0, distance(px, uPointer));
    float index = min(floor(min(1.0, coverage + lit * 0.45) * uGlyphCount), uGlyphCount - 1.0);
    float glyph = sampleGlyph(index, fract(inkCoord), inkCoord);
    vec3 inkColor = uInkColor;
    if (incoming && uRise.z >= 0.0) {
      // Rows count downward. Increasing the phase sweeps light upward without a seam.
      float y = ((inkCell.y + 0.5) * uCell - uRise.x) / uRise.y;
      float wave = 0.5 + 0.5 * cos(6.2831853 * (y * 0.86 + uRise.z));
      inkColor = mix(vec3(0.48, 0.75, 1.0), uInkColor, wave);
      glyph *= mix(0.44, 1.0, wave);
    }
    color = mix(color, vec4(inkColor, 1.0), glyph);
    color.rgb = min(vec3(1.0), color.rgb + vec3(1.0, 0.98, 0.92) * glow * glow * 0.07 * (1.0 - glyph));
  }
  fragColor = color;
}`;
