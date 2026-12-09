// Entry point: builds the screen and wires the index, the sky and the sound together.
import { HELLO_INDEX, entries as rawEntries } from "./content.js";
import { createFigure } from "./figure/logo.js";
import { bindInput } from "./input.js";
import { helloHeight, helloInset, isPhone } from "./layout.js";
import { createSky } from "./sky/sky.js";
import { sound as getSound } from "./sound/engine.js";
import { playOpening } from "./sound/opening.js";
import { createStore } from "./state.js";
import { createBackdrop } from "./ui/backdrop.js";
import { el, reducedMotion } from "./ui/dom.js";
import { createGate, enterMode, introVariant } from "./ui/gate.js";
import { createGround } from "./ui/ground.js";
import { createHeader } from "./ui/header.js";
import { createHello } from "./ui/hello.js";
import { logoTileImage, tileImage } from "./ui/icons.js";
import { createIndexNav } from "./ui/index-nav.js";
import { bindLogoLink } from "./ui/logo-link.js";
import { createPanel } from "./ui/panel.js";
import { renderReadableCopy } from "./ui/readable.js";

const MIN_LOADER_MS = 800;
const MAX_LOADER_MS = 5000;
const FONT_WAIT_MS = 1500;
const GROUND_PAINT_DELAY_MS = 1500;
// Opening B: how long the sky takes to come down the screen, and how long the plane's take-off lasts.
const SKY_SWEEP_MS = 1700;
const LOADER_EXIT_MS = { a: 700, b: 1300 };
// Room the sign-off, people cards, the privacy link and gaps need under the chat on a phone.
const PHONE_CHAT_RESERVE = 284;
// On a wide screen the chat grows upward from the grass; this keeps it clear of the header.
const WIDE_CHAT_LIMIT = "min(440px, calc(100vh - 190px))";

const app = document.getElementById("app");
const loader = app.querySelector(".loader");

// Film grain: a small tile of noise, laid over the sky to soften the gradient.
function grainImage() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return "none";
  const image = context.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const value = 104 + Math.random() * 56;
    image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = value;
    image.data[i * 4 + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  return `url(${canvas.toDataURL("image/png")})`;
}

function syncLayoutVars() {
  app.style.setProperty("--hello-height", `${helloHeight()}px`);
  app.style.setProperty("--hello-inset", `${helloInset()}px`);
  const chatLimit = isPhone() ? `${helloHeight() - PHONE_CHAT_RESERVE}px` : WIDE_CHAT_LIMIT;
  app.style.setProperty("--chat-max-height", chatLimit);
}

async function boot() {
  app.style.setProperty("--grain", grainImage());
  syncLayoutVars();
  loader.querySelector(".loader__mark").append(createFigure({ playing: true, step: 40, label: "Loading" }).element);

  // Letter tiles are drawn with the site font, so give it a moment to arrive.
  await Promise.race([
    document.fonts.load('600 100px "Host Grotesk"'),
    new Promise((resolve) => window.setTimeout(resolve, FONT_WAIT_MS)),
  ]).catch(() => {});

  // The small tile beside each entry: a finished icon, the logo on its colour, or a letter.
  const tileFor = async (work) => {
    if (work.icon) return work.icon;
    if (!work.logo) return tileImage(work.tile);
    try {
      return await logoTileImage(work.tile, work.logo);
    } catch (error) {
      console.warn(error.message);
      return tileImage(work.tile);
    }
  };
  const entries = await Promise.all(
    rawEntries.map(async (entry) => ({ ...entry, iconUrl: entry.work ? await tileFor(entry.work) : null })),
  );
  const drawings = entries.map((entry) =>
    entry.drawing.kind === "icon" ? { ...entry.drawing, src: entry.iconUrl } : entry.drawing,
  );

  const store = createStore(entries.length);
  const sound = getSound();

  const ground = createGround();
  const backdrop = createBackdrop();
  const canvas = el("canvas", { class: "sky", "aria-hidden": "true" });
  const header = createHeader({ store, sound });
  const nav = createIndexNav({ entries, store, sound });
  const panel = createPanel({ entries, sound });
  const hello = createHello({ sound });

  const stageGap = el(
    "div",
    { class: "dock__stage" },
    el("div", { class: "swipe", "data-clear": true }, [
      el("span", { class: "swipe__track", "aria-hidden": "true" }, el("span", { class: "swipe__dot" })),
      el("p", { text: "Swipe or tap to explore" }),
    ]),
  );
  const dock = el("div", { class: "dock" }, [
    el("div", { class: "dock__space" }),
    stageGap,
    el("div", { class: "dock__bottom" }, [panel.element, nav.element]),
  ]);

  app.prepend(
    ground.element,
    backdrop.element,
    el("div", { class: "grain grain--under" }),
    canvas,
    el("div", { class: "grain grain--over" }),
    header.element,
    dock,
    el("p", { class: "hint", "data-clear": true, text: "Scroll, or use ↑ ↓" }),
    hello.element,
  );
  renderReadableCopy(document.getElementById("content"));

  let skyReady = false;
  let waitedEnough = false;
  let invited = false;
  let revealed = false;
  const variant = introVariant();
  const mode = enterMode();
  app.dataset.intro = variant;
  const sky = createSky(canvas, {
    drawings,
    helloHeight,
    onReady: () => {
      skyReady = true;
      invite();
    },
  });
  const gate = createGate({ loader, sound, variant, mode, onEnter: enter });

  // Loaded: wait for the visitor's press, which is what lets the sound start.
  function invite() {
    if (invited || !skyReady || !waitedEnough) return;
    invited = true;
    gate.show();
  }

  // Opening B: the sky starts off-screen and comes down in characters.
  function sweepSkyDown() {
    const started = performance.now();
    sky.setHorizon(0, true);
    const frame = (now) => {
      const time = Math.min(1, (now - started) / SKY_SWEEP_MS);
      const eased = time < 0.5 ? 4 * time ** 3 : 1 - (-2 * time + 2) ** 3 / 2;
      if (time < 1) {
        sky.setHorizon(eased * 0.999, true);
        requestAnimationFrame(frame);
      } else {
        sky.setHorizon(store.index === HELLO_INDEX ? 1 - helloHeight() / window.innerHeight : 1);
      }
    };
    requestAnimationFrame(frame);
  }

  // Sound needs a press. Entering by one starts it now; a page that opened on its own plays
  // its opening sound on the visitor's first press instead.
  function startSound() {
    sound.unlock();
    playOpening(sound, variant);
  }

  function soundOnFirstPress() {
    const types = ["pointerdown", "keydown", "touchend"];
    const once = () => {
      types.forEach((type) => window.removeEventListener(type, once, true));
      startSound();
    };
    types.forEach((type) => window.addEventListener(type, once, { capture: true, passive: true }));
  }

  function enter() {
    if (revealed) return;
    revealed = true;
    if (mode === "click") startSound();
    else soundOnFirstPress();
    if (variant === "b" && !reducedMotion()) sweepSkyDown();
    gate.leave();
    app.dataset.revealed = "true";
    sky.reveal();
    window.setTimeout(() => loader.remove(), LOADER_EXIT_MS[variant]);
  }
  window.setTimeout(() => {
    waitedEnough = true;
    invite();
  }, MIN_LOADER_MS);
  window.setTimeout(() => {
    skyReady = true;
    invite();
  }, MAX_LOADER_MS);

  function render(index) {
    const entry = entries[index];
    const onHello = index === HELLO_INDEX;
    const showBackdrop = !onHello && !entry.sky;
    app.dataset.hello = String(onHello);
    nav.setActive(index);
    // The panel keeps the last entry's words while it fades out behind the hello screen.
    panel.show(onHello ? entries[HELLO_INDEX - 1] : entry);
    backdrop.show(entry, showBackdrop);
    header.setHello(onHello);
    sky.setActive(index);
    sky.setHorizon(onHello ? 1 - helloHeight() / window.innerHeight : 1);
    sky.setSkyAlpha(showBackdrop ? 0 : 1);
    if (onHello) ground.paint();
  }

  store.subscribe((index, previous) => {
    render(index);
    if (index === HELLO_INDEX || previous === HELLO_INDEX) sound.air(index === HELLO_INDEX);
    else sound.tickAt(nav.activeButton());
    sound.sparkle();
  });
  store.onFirstMove(() => {
    app.dataset.moved = "true";
  });

  // On phones the figure lives in the gap above the dock; tell the sky where that is.
  const reportStage = () => {
    if (!isPhone()) {
      sky.setStage(null);
      return;
    }
    const rect = stageGap.getBoundingClientRect();
    sky.setStage({ top: Math.round(rect.top), bottom: Math.round(rect.bottom) });
  };
  new ResizeObserver(reportStage).observe(stageGap);
  window.addEventListener("resize", () => {
    syncLayoutVars();
    reportStage();
    render(store.index);
  });

  render(store.index);
  reportStage();
  bindInput(store);
  bindLogoLink({ app, sky, entries, store, sound });
  window.setTimeout(() => ground.paint(), GROUND_PAINT_DELAY_MS);
}

boot();
