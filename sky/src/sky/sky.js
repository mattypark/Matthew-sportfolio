// Runs the sky: sizes the canvas, prepares each entry's ink, animates clouds,
// and wipes from one drawing to the next when the active entry changes.
import { clearMap, fillClouds } from "./clouds.js";
import { figureInk, iconInk, inkBounds, textInk } from "./ink.js";
import { logoInk } from "./logo-ink.js";
import { motionFrame } from "./logo-motion.js";
import { SkyRenderer } from "./renderer.js";

export const PALETTE = { top: "#0f56bd", bottom: "#5a9de4", dot: "#f6f5f0", ink: "#fffdf5" };

const PHONE_WIDTH = 720;
const CELL = { desktop: 6, phone: 5 };
// Drawing height in character cells.
const SIZE = { figure: 24, text: 15, icon: 30, logo: 34 };
const FRAME_MS = 62;
const CLOUD_MS = 90;
const INTRO_MS = 1800;
const WIPE_MS = 700;
const WIPE_DELAY_MS = 350;
const LEAVING_CLEAR_MS = 900;
const UI_CLEAR = { padding: 18, feather: 46 };
const INK_CLEAR = { padding: 22, feather: 56 };

/**
 * @param {HTMLCanvasElement} canvas
 * @param {object} options
 * @param {Array} options.drawings      one per entry: { kind, place?, text?, src?, scale? }
 * @param {() => number} options.helloHeight  height in CSS px of the ground on the hello screen
 * @param {() => void} options.onReady  called after the first drawing is on screen
 */
export function createSky(canvas, { drawings, helloHeight, onReady }) {
  let renderer;
  try {
    renderer = new SkyRenderer(canvas);
  } catch (error) {
    console.warn("Sky: falling back to a plain gradient.", error);
    canvas.replaceWith(Object.assign(document.createElement("div"), { className: `${canvas.className} sky--plain` }));
    requestAnimationFrame(() => onReady?.());
    return { setActive() {}, setHorizon() {}, setSkyAlpha() {}, reveal() {}, setStage() {}, inkRect: () => null, setShine() {}, destroy() {} };
  }

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const start = performance.now();
  const state = {
    active: 0,
    horizonTarget: 1,
    skyAlphaTarget: 1,
    revealed: false,
    stage: null,
    pointer: null,
    shineTarget: 0,
  };

  let inks = [];
  let bounds = [];
  let prepared = false;
  let announced = false;
  let phone = window.innerWidth < PHONE_WIDTH;
  let cellCss = CELL.desktop;
  let field = new Uint8Array(0);
  let build = 0;

  let current = -1;
  let leaving = -1;
  let shown = null;
  let previous = null;
  let switchedAt = 0;
  let revealedAt = null;
  let frame = 0;
  let frameAt = 0;
  let cloudsAt = -Infinity;
  let horizon = 1.2;
  let skyAlpha = 1;
  let shine = 0;
  let raf = 0;

  function boxFor(drawing, grid) {
    const base = SIZE[drawing.kind] * (phone ? 0.8 : 1);
    if (drawing.place === "top") {
      const y = Math.max(64 + (base * cellCss) / 2, (window.innerHeight - helloHeight() - 50) / 2 + 18);
      return { cx: grid.cols / 2, cy: y / cellCss, h: base };
    }
    const stage = state.stage;
    if (stage && stage.bottom > stage.top) {
      const rows = (stage.bottom - stage.top) / cellCss;
      return {
        cx: grid.cols / 2,
        cy: (stage.top + (stage.bottom - stage.top) * 0.56) / cellCss,
        h: Math.min(SIZE[drawing.kind], rows * 0.55),
      };
    }
    return { cx: grid.cols / 2, cy: grid.rows * (phone ? 0.15 : 0.42), h: base };
  }

  async function prepare() {
    const token = ++build;
    const width = window.innerWidth;
    const height = window.innerHeight;
    phone = width < PHONE_WIDTH;
    cellCss = phone ? CELL.phone : CELL.desktop;
    const grid = renderer.resize(width, height, Math.min(2, window.devicePixelRatio), cellCss);
    field = new Uint8Array(renderer.cloudGrid.cols * renderer.cloudGrid.rows);
    cloudsAt = -Infinity;

    await document.fonts.ready;
    // On phones the figure sits in the gap above the bottom dock, so wait until that gap is measured.
    if (phone && !state.stage) return;

    const fontFamily = getComputedStyle(document.body).fontFamily;
    const figureCache = new Map();
    const inkFor = (drawing) => {
      const box = boxFor(drawing, grid);
      if (drawing.kind === "text") return textInk(grid, box, drawing.text, fontFamily);
      if (drawing.kind === "icon") return iconInk(grid, box, drawing.src);
      // A logo keeps its own outline; `scale` evens out wide or small marks.
      if (drawing.kind === "logo") {
        return logoInk(grid, { ...box, h: box.h * (drawing.scale ?? 1) }, drawing.src, drawing.motion);
      }
      const key = `${box.cx},${box.cy},${box.h}`;
      if (!figureCache.has(key)) figureCache.set(key, figureInk(grid, box));
      return figureCache.get(key);
    };

    // The entry on screen first, then the rest one at a time so the page stays responsive.
    const first = state.active;
    const order = [first, ...drawings.map((_, index) => index).filter((index) => index !== first)];
    const nextInks = new Array(drawings.length);
    const nextBounds = new Array(drawings.length).fill(null);
    let drawn = 0;
    for (const index of order) {
      let ink = null;
      try {
        ink = await inkFor(drawings[index]);
        drawn++;
      } catch (error) {
        console.warn("Sky: could not draw entry", index, error);
      }
      if (token !== build) return;
      nextInks[index] = ink;
      nextBounds[index] = ink ? inkBounds(ink, grid, width / grid.cols) : null;
      if (index === first) {
        inks = nextInks;
        bounds = nextBounds;
        prepared = true;
        current = -1;
        shown = null;
      }
      await new Promise((resolve) => window.setTimeout(resolve, 0));
      if (token !== build) return;
    }
    // How many entries have a drawing ready, for the checks.
    canvas.dataset.drawn = String(drawn);
  }

  function clearZones(now) {
    const zones = [];
    for (const element of document.querySelectorAll("[data-clear]")) {
      const rect = element.getBoundingClientRect();
      if (rect.width && rect.height && getComputedStyle(element).opacity !== "0") zones.push({ rect, ...UI_CLEAR });
    }
    if (revealedAt !== null && current >= 0 && bounds[current]) zones.push({ rect: bounds[current], ...INK_CLEAR });
    if (leaving >= 0 && now - switchedAt < LEAVING_CLEAR_MS && bounds[leaving]) {
      zones.push({ rect: bounds[leaving], ...INK_CLEAR });
    }
    return zones;
  }

  function updateClouds(now, still) {
    const { cols, rows } = renderer.cloudGrid;
    const intro = revealedAt === null ? 0 : still ? 1 : Math.min(1, (now - revealedAt) / INTRO_MS);
    fillClouds(field, {
      cols,
      rows,
      seconds: still ? 0 : (now - start) / 1000,
      intro,
      phone,
      clear: clearMap(cols, rows, clearZones(now)),
    });
    renderer.setClouds(field);
  }

  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (document.hidden) return;
    const still = motion.matches;

    const horizonGoal = state.horizonTarget >= 1 ? 1.2 : state.horizonTarget;
    horizon = still ? horizonGoal : horizon + (horizonGoal - horizon) * 0.075;
    if (Math.abs(horizon - horizonGoal) < 0.0005) horizon = horizonGoal;
    skyAlpha = still ? state.skyAlphaTarget : skyAlpha + (state.skyAlphaTarget - skyAlpha) * 0.06;
    if (Math.abs(skyAlpha - state.skyAlphaTarget) < 0.002) skyAlpha = state.skyAlphaTarget;
    shine = still ? state.shineTarget : shine + (state.shineTarget - shine) * 0.14;
    if (Math.abs(shine - state.shineTarget) < 0.004) shine = state.shineTarget;

    if (revealedAt === null && state.revealed) revealedAt = now;
    const inIntro = revealedAt !== null && now - revealedAt < INTRO_MS + 100;
    if (now - cloudsAt > CLOUD_MS || inIntro) {
      cloudsAt = now;
      updateClouds(now, still);
    }

    if (!prepared) {
      renderer.setInk(null, null);
      renderer.render({ wipe: 1, palette: PALETTE, horizon, skyAlpha });
      return;
    }

    let dirty = false;
    if (state.active !== current) {
      leaving = current;
      previous = shown;
      current = state.active;
      switchedAt = now;
      frame = 0;
      dirty = true;
    }

    const ink = inks[current];
    const effect = drawings[current].motion;
    const elapsed = now - switchedAt;
    let next = ink ?? null;
    if (Array.isArray(ink)) {
      if (still) frame = 0;
      else if (effect) frame = motionFrame(effect, elapsed);
      else if (now - frameAt > FRAME_MS) {
        frameAt = now;
        frame = (frame + 1) % ink.length;
      }
      next = ink[frame];
    }
    if (next !== shown) {
      shown = next;
      dirty = true;
    }
    if (dirty) renderer.setInk(shown, previous);

    const wipeStart = revealedAt === null ? Infinity : Math.max(switchedAt, revealedAt + WIPE_DELAY_MS);
    const wipe = still && revealedAt !== null ? 1.01 : Math.max(0, Math.min(1.01, (now - wipeStart) / WIPE_MS));
    // Blend successive cloud fields on the dotted sky without resampling noise on every frame.
    const cloudPhase = drawings[current].smoothClouds && !still && !inIntro
      ? Math.min(1, (now - cloudsAt) / CLOUD_MS)
      : -1;
    const rise = effect === "rise" && bounds[current] && !still
      ? { rect: bounds[current], phase: (elapsed % 2600) / 2600 }
      : null;
    renderer.render({ wipe, palette: PALETTE, horizon, skyAlpha, pointer: state.pointer, shine, cloudPhase, rise });

    if (!announced) {
      announced = true;
      onReady?.();
    }
  }

  let resizeTimer = 0;
  const scheduleBuild = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => void prepare(), 120);
  };
  window.addEventListener("resize", scheduleBuild);

  void prepare();
  raf = requestAnimationFrame(tick);

  return {
    setActive(index) {
      state.active = index;
    },
    // share: 0..1 of the screen height that stays sky; 1 means all of it.
    // `immediate` jumps there instead of easing, for a sweep the caller times itself.
    setHorizon(share, immediate = false) {
      state.horizonTarget = share;
      if (immediate) horizon = share >= 1 ? 1.2 : share;
    },
    setSkyAlpha(alpha) {
      state.skyAlphaTarget = alpha;
    },
    reveal() {
      state.revealed = true;
    },
    // Where the drawing on show sits, in CSS pixels, or null when there is none yet.
    inkRect() {
      return prepared && revealedAt !== null && current >= 0 ? (bounds[current] ?? null) : null;
    },
    // Lights the drawing around a point (CSS pixels) while `on` is true.
    setShine(x, y, on) {
      state.pointer = { x, y };
      state.shineTarget = on ? 1 : 0;
    },
    setStage(stage) {
      const changed = state.stage?.top !== stage?.top || state.stage?.bottom !== stage?.bottom;
      state.stage = stage;
      if (changed) scheduleBuild();
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", scheduleBuild);
      build++;
      renderer.destroy();
    },
  };
}
