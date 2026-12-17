// WebGL2 renderer for the sky. Owns the program and three textures:
// ink (current + previous drawing), cloud field, and the character atlas.
import { FRAGMENT, VERTEX } from "./shaders.js";

// Light to heavy. A cell's coverage picks its character.
const GLYPHS = [".", ":", "-", "=", "+", "*", "#", "@"];
const GLYPH_SIZE = 64;
const DISSOLVE_ROWS = 5;
const SHINE_RADIUS_CSS = 150; // how far the pointer's light reaches, in CSS pixels

const UNIFORMS = [
  "uResolution",
  "uCell",
  "uPitch",
  "uInkGrid",
  "uCloudGrid",
  "uCloudPhase",
  "uRise",
  "uInk",
  "uCloud",
  "uGlyphs",
  "uGlyphCount",
  "uWipe",
  "uSkyTop",
  "uSkyBottom",
  "uDotColor",
  "uInkColor",
  "uHorizon",
  "uBand",
  "uSkyAlpha",
  "uPointer",
  "uShine",
  "uShineRadius",
];

function hexToRgb(hex) {
  const value = parseInt(hex.slice(1), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

export class SkyRenderer {
  constructor(canvas) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: true, premultipliedAlpha: true });
    if (!gl) throw new Error("WebGL2 unavailable");
    this.canvas = canvas;
    this.gl = gl;
    this.cell = 12;
    this.pitch = 24;
    this.inkGrid = { cols: 1, rows: 1 };
    this.cloudGrid = { cols: 1, rows: 1 };
    this.inkPixels = new Uint8Array(4);
    this.pixelRatio = 1;

    this.program = this.createProgram();
    gl.bindVertexArray(gl.createVertexArray());
    this.inkTexture = this.createTexture(gl.NEAREST);
    this.cloudTexture = this.createTexture(gl.NEAREST);
    this.glyphTexture = this.createGlyphAtlas();
    this.uniforms = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(this.program, name)]));
  }

  createProgram() {
    const gl = this.gl;
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader) ?? "Shader failed to compile");
      }
      return shader;
    };
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) ?? "Program failed to link");
    }
    return program;
  }

  createTexture(filter) {
    const gl = this.gl;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  createGlyphAtlas() {
    const gl = this.gl;
    const atlas = document.createElement("canvas");
    atlas.width = GLYPH_SIZE * GLYPHS.length;
    atlas.height = GLYPH_SIZE;
    const context = atlas.getContext("2d");
    if (context) {
      context.fillStyle = "#000";
      context.fillRect(0, 0, atlas.width, atlas.height);
      context.fillStyle = "#fff";
      context.font = `600 ${GLYPH_SIZE * 0.78}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      GLYPHS.forEach((glyph, index) => {
        context.save();
        context.translate(GLYPH_SIZE * index + GLYPH_SIZE / 2, GLYPH_SIZE * 0.54);
        // Characters are narrow; widen them so they fill their square cell.
        context.scale(1.25, 1);
        context.fillText(glyph, 0, 0);
        context.restore();
      });
    }
    const texture = this.createTexture(gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    gl.generateMipmap(gl.TEXTURE_2D);
    return texture;
  }

  // cellCss is the character cell in CSS pixels; cloud dots are twice that.
  resize(width, height, pixelRatio, cellCss) {
    this.canvas.width = Math.round(width * pixelRatio);
    this.canvas.height = Math.round(height * pixelRatio);
    this.pixelRatio = pixelRatio;
    this.cell = cellCss * pixelRatio;
    this.pitch = this.cell * 2;
    this.inkGrid = {
      cols: Math.ceil(this.canvas.width / this.cell),
      rows: Math.ceil(this.canvas.height / this.cell),
    };
    this.cloudGrid = {
      cols: Math.ceil(this.canvas.width / this.pitch),
      rows: Math.ceil(this.canvas.height / this.pitch),
    };
    this.inkPixels = new Uint8Array(this.inkGrid.cols * this.inkGrid.rows * 4);
    this.cloudPixels = new Uint8Array(this.cloudGrid.cols * this.cloudGrid.rows * 2);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    return this.inkGrid;
  }

  setClouds(field) {
    const gl = this.gl;
    // Red holds the new field, green the previous sample for smooth dot growth.
    const pixels = this.cloudPixels;
    for (let i = 0; i < field.length; i++) {
      pixels[2 * i + 1] = pixels[2 * i];
      pixels[2 * i] = field[i];
    }
    gl.bindTexture(gl.TEXTURE_2D, this.cloudTexture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, this.cloudGrid.cols, this.cloudGrid.rows, 0, gl.RG, gl.UNSIGNED_BYTE, pixels);
  }

  // Packs the drawing on show (r, g) and the one it replaces (b, a) into one texture,
  // so the shader can wipe between them cell by cell.
  setInk(current, previous) {
    const pixels = this.inkPixels;
    const count = this.inkGrid.cols * this.inkGrid.rows;
    for (let i = 0; i < count; i++) {
      pixels[i * 4] = current ? current.coverage[i] : 0;
      pixels[i * 4 + 1] = current ? current.halo[i] : 0;
      pixels[i * 4 + 2] = previous ? previous.coverage[i] : 0;
      pixels[i * 4 + 3] = previous ? previous.halo[i] : 0;
    }
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.inkTexture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.inkGrid.cols, this.inkGrid.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  }

  // horizon: 0..1 share of the height that stays sky (1 or more = all sky).
  // pointer (CSS pixels) and shine (0..1) light the drawing where the pointer is.
  render({ wipe, palette, horizon = 1, skyAlpha = 1, pointer = null, shine = 0, cloudPhase = -1, rise = null }) {
    const gl = this.gl;
    const u = this.uniforms;
    const band = DISSOLVE_ROWS * this.pitch;
    gl.useProgram(this.program);
    gl.uniform2f(u.uResolution, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.uCell, this.cell);
    gl.uniform1f(u.uPitch, this.pitch);
    gl.uniform2f(u.uInkGrid, this.inkGrid.cols, this.inkGrid.rows);
    gl.uniform2f(u.uCloudGrid, this.cloudGrid.cols, this.cloudGrid.rows);
    gl.uniform1f(u.uCloudPhase, cloudPhase);
    if (rise) {
      const { top, bottom } = rise.rect;
      gl.uniform3f(u.uRise, top * this.pixelRatio, (bottom - top) * this.pixelRatio, rise.phase);
    } else {
      gl.uniform3f(u.uRise, 0, 1, -1);
    }
    gl.uniform1f(u.uGlyphCount, GLYPHS.length);
    gl.uniform1f(u.uWipe, wipe);
    gl.uniform3f(u.uSkyTop, ...hexToRgb(palette.top));
    gl.uniform3f(u.uSkyBottom, ...hexToRgb(palette.bottom));
    gl.uniform3f(u.uDotColor, ...hexToRgb(palette.dot));
    gl.uniform3f(u.uInkColor, ...hexToRgb(palette.ink));
    gl.uniform1f(u.uHorizon, horizon >= 1 ? this.canvas.height + band * 2 : horizon * this.canvas.height);
    gl.uniform1f(u.uBand, band);
    gl.uniform1f(u.uSkyAlpha, skyAlpha);
    gl.uniform2f(u.uPointer, (pointer?.x ?? 0) * this.pixelRatio, (pointer?.y ?? 0) * this.pixelRatio);
    gl.uniform1f(u.uShine, pointer ? shine : 0);
    gl.uniform1f(u.uShineRadius, SHINE_RADIUS_CSS * this.pixelRatio);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.inkTexture);
    gl.uniform1i(u.uInk, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.cloudTexture);
    gl.uniform1i(u.uCloud, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.glyphTexture);
    gl.uniform1i(u.uGlyphs, 2);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  destroy() {
    const gl = this.gl;
    gl.deleteTexture(this.inkTexture);
    gl.deleteTexture(this.cloudTexture);
    gl.deleteTexture(this.glyphTexture);
    gl.deleteProgram(this.program);
  }
}
